# K24: RISE OF CIVILIZATIONS — TPY / команда @
# Замініть URL на адресу розміщеної Mini App.
# Шаблон для вставлення у ваш TPY-обробник команди /start.

WEBAPP_URL = "https://YOUR-USERNAME.github.io/k24-rise/"

if message and message.text and message.text.split()[0].split("@")[0] == "/start":
    keyboard = {
        "inline_keyboard": [
            [{"text": "🌍 ВІДКРИТИ K24: RISE OF CIVILIZATIONS",
              "web_app": {"url": WEBAPP_URL}}]
        ]
    }
    bot.sendMessage(
        chat_id=message.chat.id,
        text="<b>🏛️ K24: RISE OF CIVILIZATIONS</b>\n\n"
             "Створи власну державу, розвивай економіку та підкорюй глобальний світ.\n\n"
             "<i>BUILD YOUR EMPIRE. WRITE YOUR HISTORY.</i>",
        parse_mode="HTML",
        reply_markup=keyboard
    )
