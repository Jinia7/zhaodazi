/* 生成本地支付联调环境：RSA 密钥对 + 模拟支付宝网关 + 干净数据 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const dir = path.join(__dirname, '_pay_test');
if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding:  { type: 'spki',  format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
});
fs.writeFileSync(path.join(dir, 'test_private.pem'), privateKey);
fs.writeFileSync(path.join(dir, 'test_public.pem'), publicKey);

fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify({
  alipay: {
    appId: '2024001234567890',
    privateKey: privateKey,
    alipayPublicKey: publicKey,
    sellerId: '2088000000000001',
    sandbox: true
  }
}, null, 2), 'utf8');

fs.writeFileSync(path.join(dir, 'data.json'), JSON.stringify({
  posts: [], users: [], messages: [], friendRequests: [], friends: [],
  orders: [], entitlements: []
}, null, 2), 'utf8');

fs.copyFileSync(path.join(__dirname, '管理端口发布', 'server.js'), path.join(dir, 'server.js'));
fs.copyFileSync(path.join(__dirname, '用户版页面.html'), path.join(dir, 'index.html'));
console.log('测试环境就绪:', dir);
console.log('私钥长度:', privateKey.length, '公钥长度:', publicKey.length);
