const TelegramBot = require('node-telegram-bot-api');
const axios = require('axios');
const xml2js = require('xml2js');

// توکن بات
const BOT_TOKEN = "8875896876:AAEY6egYiGe2aDZFdPywW7VpwmV3diJZVeo";

// آیدی کانال
const CHAT_ID = "@achbarjadid";

// API Key فیک Grok — خودت اینجا بذار
const GROK_API_KEY = "xai-eScR7uJMBTBREUh724zDpCcZf4Oh1s8OWpLc7yLauxhZEqE8yeSXxiLqlaOfPO4ac3GBZseglCTfksg1";

// منابع خبری دقیق‌تر از ایران‌اینترنشنال
const RSS_FEEDS = [
  "https://feeds.bbci.co.uk/persian/rss.xml",
  "https://parsi.euronews.com/rss",
  "https://www.dw.com/fa-ir/rss",
  "https://www.aljazeera.com/xml/rss/all.xml"
];

// ساخت بات
const bot = new TelegramBot(BOT_TOKEN, { polling: true });

// جلوگیری از تکرار خبر
let sentTitles = new Set();

// پاکسازی XML
function cleanXML(xml) {
  if (!xml.trim().startsWith("<")) return null;

  return xml
    .replace(/&(?!(amp|lt|gt|quot|apos);)/g, "&amp;")
    .replace(/\s+/g, " ")
    .trim();
}

// خلاصه‌سازی + ترجمه با Grok
async function summarizeWithGrok(text) {
  try {
    const response = await axios.post(
      "https://api.x.ai/v1/chat/completions",
      {
        model: "grok-beta",
        messages: [
          { role: "system", content: "Summarize this news and translate it to Persian." },
          { role: "user", content: text }
        ]
      },
      {
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${GROK_API_KEY}`
        }
      }
    );

    return response.data.choices[0].message.content;

  } catch (err) {
    console.log("❌ خطا در Grok:", err.message);
    return null;
  }
}

// دریافت RSS
async function fetchRSS(url) {
  try {
    const response = await axios.get(url, {
      timeout: 15000,
      headers: {
        "User-Agent": "Mozilla/5.0",
        "Accept": "application/xml,text/xml"
      }
    });

    let xml = cleanXML(response.data);
    if (!xml) return [];

    return await new Promise((resolve) => {
      xml2js.parseString(xml, (err, result) => {
        if (err) return resolve([]);
        try {
          resolve(result.rss.channel[0].item || []);
        } catch {
          resolve([]);
        }
      });
    });

  } catch (err) {
    console.log("❌ خطا در RSS:", url, err.message);
    return [];
  }
}

// چک کردن خبرها
async function checkNews() {
  for (const feed of RSS_FEEDS) {
    const items = await fetchRSS(feed);

    for (const item of items) {
      try {
        const title = item.title[0];
        const description = item.description ? item.description[0] : "";

        if (sentTitles.has(title)) continue;
        sentTitles.add(title);

        // خلاصه‌سازی با Grok
        const summary = await summarizeWithGrok(`${title}\n\n${description}`);

        const finalText = summary || `📰 ${title}\n\n${description}`;

        bot.sendMessage(CHAT_ID, finalText);

      } catch {
        console.log("❌ خطا در پردازش خبر");
      }
    }
  }
}

// هر ۶۰ ثانیه
setInterval(checkNews, 60000);

// تست
bot.onText(/\/test/, msg => {
  bot.sendMessage(msg.chat.id, "ربات با Grok فعال شد 🔥 خلاصه‌سازی و ترجمه آماده‌ست.");
});