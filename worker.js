cat > /root/setup.sh <<'EOS'
#!/bin/bash
set -e
PORT=27163
HOST=nl-ams04.altare.global
mkdir -p /root/xray /root/sub
if [ ! -x /root/xray/xray ]; then
  cd /tmp
  curl -L -o xray.zip https://github.com/XTLS/Xray-core/releases/download/v25.3.6/Xray-linux-64.zip
  unzip -o xray.zip -d /root/xray
  chmod +x /root/xray/xray
fi
[ -f /root/cert.pem ] || openssl req -x509 -newkey rsa:2048 -keyout /root/key.pem -out /root/cert.pem -days 3650 -nodes -subj "/CN=www.cloudflare.com"
PASS=$(head -c 18 /dev/urandom | base64 | tr -d '/+=')
cat > /root/xray.json <<EOF
{
  "log": {"loglevel": "warning"},
  "inbounds": [{
    "port": $PORT,
    "protocol": "trojan",
    "settings": {"clients": [{"password": "$PASS"}]},
    "streamSettings": {
      "network": "tcp",
      "security": "tls",
      "tlsSettings": {"certificates": [{"certificateFile": "/root/cert.pem", "keyFile": "/root/key.pem"}]}
    }
  }],
  "outbounds": [{"protocol": "freedom"}]
}
EOF
cat > /root/sub/all.yaml <<EOF
proxies:
  - name: "荷兰直连-Trojan"
    type: trojan
    server: $HOST
    port: $PORT
    password: "$PASS"
    udp: true
    sni: www.cloudflare.com
    skip-cert-verify: true
proxy-groups:
  - name: PROXY
    type: select
    proxies: ["荷兰直连-Trojan", DIRECT]
rules:
  - MATCH,PROXY
EOF
cat > /root/watchdog.sh <<'EOF'
#!/bin/bash
pgrep -f "xray run" >/dev/null || nohup /root/xray/xray run -c /root/xray.json > /root/xray.log 2>&1 &
EOF
chmod +x /root/watchdog.sh
pkill -f "xray run" || true
sleep 1
nohup /root/xray/xray run -c /root/xray.json > /root/xray.log 2>&1 &
sleep 2
pgrep -a xray
ss -tlnp | grep $PORT
echo "===== Clash 配置（复制保存导入）====="
cat /root/sub/all.yaml
echo "===== DONE ====="
EOS
bash /root/setup.sh
