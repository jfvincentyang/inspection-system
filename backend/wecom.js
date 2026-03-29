const axios = require('axios');
require('dotenv').config();

const CORP_ID = process.env.WECOM_CORP_ID;
const AGENT_ID = process.env.WECOM_AGENT_ID;
const SECRET = process.env.WECOM_SECRET;

// 缓存 access_token
let accessToken = null;
let tokenExpireTime = 0;

/**
 * 获取 access_token
 */
async function getAccessToken() {
  // 如果缓存有效，直接返回
  if (accessToken && Date.now() < tokenExpireTime) {
    return accessToken;
  }

  const url = `https://qyapi.weixin.qq.com/cgi-bin/gettoken?corpid=${CORP_ID}&corpsecret=${SECRET}`;
  const res = await axios.get(url);

  if (res.data.errcode === 0) {
    accessToken = res.data.access_token;
    // 提前5分钟过期
    tokenExpireTime = Date.now() + (res.data.expires_in - 300) * 1000;
    return accessToken;
  } else {
    throw new Error(`获取access_token失败: ${res.data.errmsg}`);
  }
}

/**
 * 获取用户身份信息
 * @param {string} code - 企微授权码
 */
async function getUserInfo(code) {
  const token = await getAccessToken();
  const url = `https://qyapi.weixin.qq.com/cgi-bin/auth/getuserinfo?access_token=${token}&code=${code}`;
  const res = await axios.get(url);

  if (res.data.errcode === 0) {
    return {
      userid: res.data.userid,
      user_ticket: res.data.user_ticket,
      external_userid: res.data.external_userid
    };
  } else {
    throw new Error(`获取用户信息失败: ${res.data.errmsg}`);
  }
}

/**
 * 获取用户详细信息
 * @param {string} userid - 用户ID
 */
async function getUserDetail(userid) {
  const token = await getAccessToken();
  const url = `https://qyapi.weixin.qq.com/cgi-bin/user/get?access_token=${token}&userid=${userid}`;
  const res = await axios.get(url);

  if (res.data.errcode === 0) {
    return {
      userid: res.data.userid,
      name: res.data.name,
      avatar: res.data.avatar,
      mobile: res.data.mobile,
      department: res.data.department,
      position: res.data.position
    };
  } else {
    throw new Error(`获取用户详情失败: ${res.data.errmsg}`);
  }
}

/**
 * 发送应用消息
 * @param {object} options - 消息选项
 */
async function sendMessage(options) {
  const token = await getAccessToken();
  const url = `https://qyapi.weixin.qq.com/cgi-bin/message/send?access_token=${token}`;

  const data = {
    touser: options.touser,
    msgtype: options.msgtype || 'text',
    agentid: parseInt(AGENT_ID),
    ...options.content,
    safe: 0
  };

  const res = await axios.post(url, data);

  if (res.data.errcode === 0) {
    return { success: true, msgid: res.data.msgid };
  } else {
    throw new Error(`发送消息失败: ${res.data.errmsg}`);
  }
}

/**
 * 发送文本消息
 * @param {string} userid - 用户ID
 * @param {string} content - 消息内容
 */
async function sendTextMessage(userid, content) {
  return sendMessage({
    touser: userid,
    msgtype: 'text',
    content: { text: { content } }
  });
}

/**
 * 发送任务卡片消息
 * @param {string} userid - 用户ID
 * @param {object} card - 卡片内容
 */
async function sendTaskCard(userid, card) {
  return sendMessage({
    touser: userid,
    msgtype: 'template_card',
    content: {
      template_card: {
        card_type: 'text_notice',
        main_title: {
          title: card.title,
          desc: card.desc || ''
        },
        sub_title_text: card.subtitle || '',
        card_action: {
          type: 1,
          url: card.url
        },
        button_selection: {
          question_key: 'task_action',
          title: '操作',
          option_list: [
            {
              id: 'view',
              text: '查看详情'
            }
          ]
        }
      }
    }
  });
}

/**
 * 构造OAuth授权URL
 * @param {string} redirectUri - 回调地址
 * @param {string} state - 状态参数
 */
function getOAuthUrl(redirectUri, state = '') {
  const encodedUri = encodeURIComponent(redirectUri);
  return `https://open.weixin.qq.com/connect/oauth2/authorize?appid=${CORP_ID}&redirect_uri=${encodedUri}&response_type=code&scope=snsapi_base&state=${state}#wechat_redirect`;
}

module.exports = {
  getAccessToken,
  getUserInfo,
  getUserDetail,
  sendMessage,
  sendTextMessage,
  sendTaskCard,
  getOAuthUrl,
  CORP_ID,
  AGENT_ID
};