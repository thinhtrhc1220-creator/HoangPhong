// Dùng với PM2 (tuỳ chọn):  npm i -g pm2  →  pm2 start ecosystem.config.js  →  pm2 logs tatsuytb
// index.js đã tự giám sát/khởi động lại bot; PM2 chỉ giữ cho index.js luôn sống.
module.exports = {
  apps: [{
    name: 'tatsuytb',
    script: 'index.js',
    cwd: __dirname,
    autorestart: true,
    restart_delay: 15000,
    max_restarts: 20,
    min_uptime: '60s',
    stop_exit_codes: [0, 3, 4, 5], // 0 dừng chủ động | 3 lỗi đăng nhập | 4 lỗi config | 5 chết liên tục → KHÔNG tự chạy lại
    time: true,
    out_file: 'Horizon_Database/pm2-out.log',
    error_file: 'Horizon_Database/pm2-err.log',
    merge_logs: true
  }]
};
