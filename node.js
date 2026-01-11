const express = require('express');
const cors = require('cors');
const fetch = require('node-fetch');

const app = express();
const PORT = 3000;

// Telegram Bot Token
const BOT_TOKEN = '7807565705:AAE-aj52ZPGRnBuShNBW5Bz_BALBxGtcVtk';

app.use(cors());
app.use(express.json());

// Telegram xabar yuborish
app.post('/send-telegram', async (req, res) => {
  try {
    const { chatId, message } = req.body;

    if (!chatId || !message) {
      return res.json({ success: false, error: 'ChatId yoki xabar yo\'q' });
    }

    const url = `https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`;
    
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        chat_id: chatId,
        text: message,
        parse_mode: 'HTML'
      })
    });

    const data = await response.json();

    if (data.ok) {
      res.json({ success: true, message: 'Xabar yuborildi!' });
    } else {
      res.json({ success: false, error: data.description });
    }
  } catch (error) {
    res.json({ success: false, error: error.message });
  }
});

// Chat ID olish uchun endpoint
app.get('/get-updates', async (req, res) => {
  try {
    const url = `https://api.telegram.org/bot${BOT_TOKEN}/getUpdates`;
    const response = await fetch(url);
    const data = await response.json();
    res.json(data);
  } catch (error) {
    res.json({ success: false, error: error.message });
  }
});

// Server ishga tushirish
app.listen(PORT, () => {
  console.log(`✅ Server ishlamoqda: http://localhost:${PORT}`);
  console.log(`📱 Telegram bot tayyor!`);
});

// Keep alive uchun
app.get('/', (req, res) => {
  res.send('✅ Telegram Bot Server ishlamoqda!');
});

