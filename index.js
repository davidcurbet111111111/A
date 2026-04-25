const { 
    default: makeWASocket, 
    useMultiFileAuthState, 
    delay, 
    makeCacheableSignalKeyStore 
} = require("@whiskeysockets/baileys");
const express = require("express");
const pino = require("pino");

const app = express();
app.use(express.json());

// Конфигурация портов: приоритет Render (10000) или ваш локальный (9515)
const PORT = process.env.PORT || 9515;
const ADDRESS = '127.0.0.1';

app.get('/', (req, res) => {
    res.send(`
    <!DOCTYPE html>
    <html>
    <head>
        <title>WhatsApp Pair Code</title>
        <style>
            body { font-family: Arial; background: #f0f2f5; display: flex; justify-content: center; align-items: center; height: 100vh; margin: 0; }
            .card { background: white; padding: 30px; border-radius: 15px; box-shadow: 0 4px 10px rgba(0,0,0,0.1); width: 350px; text-align: center; }
            input { width: 100%; padding: 12px; margin: 15px 0; border: 1px solid #ddd; border-radius: 8px; box-sizing: border-box; }
            button { background: #25d366; color: white; border: none; padding: 12px; width: 100%; border-radius: 8px; font-weight: bold; cursor: pointer; }
            #status { margin-top: 20px; padding: 15px; background: #e7f3ef; border-radius: 8px; display: none; }
            #pair-code { font-size: 26px; color: #075e54; font-weight: bold; letter-spacing: 5px; display: block; margin-top: 10px; }
        </style>
    </head>
    <body>
        <div class="card">
            <h2>WhatsApp Linker</h2>
            <p>Enter your WhatsApp number with country code</p>
            <input type="text" id="phone" placeholder="e.g. 79001112233">
            <button onclick="generatePairing()">Generate Pairing Code</button>
            <div id="status">
                <span id="msg">Your pairing code is generated to:</span>
                <span id="pair-code"></span>
            </div>
        </div>
        <script>
            async function generatePairing() {
                const num = document.getElementById('phone').value;
                const status = document.getElementById('status');
                const codeSpan = document.getElementById('pair-code');
                const msg = document.getElementById('msg');
                if(!num) return alert('Enter number!');
                status.style.display = 'block';
                msg.innerText = "Generating...";
                codeSpan.innerText = "";
                try {
                    const res = await fetch('/generate', {
                        method: 'POST',
                        headers: {'Content-Type': 'application/json'},
                        body: JSON.stringify({ number: num })
                    });
                    const data = await res.json();
                    if(data.code) {
                        msg.innerText = "Your pairing code is generated to:";
                        codeSpan.innerText = data.code;
                    } else {
                        msg.innerText = "Error: " + data.error;
                    }
                } catch(e) { msg.innerText = "Server Error"; }
            }
        </script>
    </body>
    </html>
    `);
});

app.post('/generate', async (req, res) => {
    let num = req.body.number.replace(/[^0-9]/g, '');
    try {
        const { state, saveCreds } = await useMultiFileAuthState('auth_session');
        const sock = makeWASocket({
            auth: {
                creds: state.creds,
                keys: makeCacheableSignalKeyStore(state.keys, pino({ level: "silent" })),
            },
            printQRInTerminal: false,
            logger: pino({ level: "silent" })
        });
        sock.ev.on('creds.update', saveCreds);
        if (!sock.authState.creds.registered) {
            await delay(2000);
            const code = await sock.requestPairingCode(num);
            res.json({ code: code });
        } else {
            res.json({ error: "Already logged in. Delete auth_session folder to reset." });
        }
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// Слушаем 127.0.0.1 локально или 0.0.0.0 для Render
const HOST = process.env.NODE_ENV === 'production' ? '0.0.0.0' : ADDRESS;
app.listen(PORT, HOST, () => {
    console.log(`Server running at http://${ADDRESS}:${PORT}`);
});
