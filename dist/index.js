"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const discord_js_1 = require("discord.js");
const openai_1 = __importDefault(require("openai"));
// 환경변수 상태 출력 (디버깅용)
console.log('🔍 ENV CHECK:');
console.log('  DISCORD_BOT_TOKEN:', process.env.DISCORD_BOT_TOKEN ? '✅ set' : '❌ missing');
console.log('  OPENAI_API_KEY:', process.env.OPENAI_API_KEY ? '✅ set' : '❌ missing');
console.log('  ANNOUNCEMENT_CHANNEL_ID:', process.env.ANNOUNCEMENT_CHANNEL_ID ? '✅ set' : '❌ missing');
console.log('  SAY_HELLO_CHANNEL_ID:', process.env.SAY_HELLO_CHANNEL_ID ? '✅ set' : '❌ missing');
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
if (!OPENAI_API_KEY) {
    console.error('❌ OPENAI_API_KEY is not set. Exiting.');
    process.exit(1);
}
const client = new discord_js_1.Client({
    intents: [
        discord_js_1.GatewayIntentBits.Guilds,
        discord_js_1.GatewayIntentBits.GuildMessages,
        discord_js_1.GatewayIntentBits.MessageContent,
    ],
});
const openai = new openai_1.default({ apiKey: OPENAI_API_KEY });
// 번역 제외 채널. #announcement는 항상 제외(하드코딩) + 환경변수로 추가 지정 가능.
// EXCLUDED_CHANNEL_IDS: 쉼표 구분으로 여러 채널 ID 지정 가능 (예: "111,222").
const EXCLUDED_CHANNELS = new Set([
    '1486998313520730123', // #announcement
    process.env.ANNOUNCEMENT_CHANNEL_ID,
    ...(process.env.EXCLUDED_CHANNEL_IDS ?? '').split(','),
]
    .map((id) => (id ?? '').trim())
    .filter((id) => id.length > 0));
console.log('🚫 번역 제외 채널:', [...EXCLUDED_CHANNELS].join(', ') || '(none)');
function detectLanguage(text) {
    const koreanChars = (text.match(/[\uAC00-\uD7A3\u1100-\u11FF\u3130-\u318F]/g) || []).length;
    const englishChars = (text.match(/[a-zA-Z]/g) || []).length;
    if (koreanChars === 0 && englishChars === 0)
        return 'other';
    if (koreanChars >= englishChars)
        return 'korean';
    return 'english';
}
async function translate(text, targetLang) {
    const response = await openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
            {
                role: 'system',
                content: `You are a translator for APE CAMP 2026, an art and technology camp. Translate the following message to ${targetLang}. Keep the tone natural and conversational. Return only the translated text with no explanation.`,
            },
            {
                role: 'user',
                content: text,
            },
        ],
        max_tokens: 1000,
    });
    return response.choices[0].message.content?.trim() ?? null;
}
client.once(discord_js_1.Events.ClientReady, (c) => {
    console.log(`✅ Logged in as ${c.user.tag}`);
});
// 팀봇 ID — 요약 메시지는 번역 허용
const TEAM_BOT_ID = '1493865234664783972';
client.on(discord_js_1.Events.MessageCreate, async (message) => {
    // 팀봇 외 봇 메시지 무시
    if (message.author.bot && message.author.id !== TEAM_BOT_ID)
        return;
    // 제외 채널 무시
    if (EXCLUDED_CHANNELS.has(message.channelId))
        return;
    const content = message.content.trim();
    if (!content)
        return;
    const lang = detectLanguage(content);
    if (lang === 'other')
        return;
    const targetLang = lang === 'korean' ? 'English' : 'Korean';
    try {
        const translated = await translate(content, targetLang);
        if (!translated)
            return;
        if (message.channel instanceof discord_js_1.TextChannel || 'send' in message.channel) {
            await message.channel.send(translated);
        }
    }
    catch (error) {
        console.error('Translation error:', error);
    }
});
const token = process.env.DISCORD_BOT_TOKEN;
if (!token) {
    console.error('❌ DISCORD_BOT_TOKEN is not set');
    process.exit(1);
}
client.login(token);
