const http = require("http");
     const { Client, GatewayIntentBits, Partials } = require(
     "discord.js");

     const client = new Client({
       intents: [
         GatewayIntentBits.Guilds,
         GatewayIntentBits.GuildMessages,
         GatewayIntentBits.MessageContent,
         GatewayIntentBits.DirectMessages,
       ],
       partials: [Partials.Channel],
     });

     const server = http.createServer((req, res) => {
       res.writeHead(200, { "Content-Type": "application/
     json" });
       res.end(JSON.stringify({ status: "ok", bot: client.
     user ? client.user.tag : "starting" }));
     });
     server.listen(process.env.PORT || 3000, () => {
       console.log("Keep-alive server on port " + (process.
     env.PORT || 3000));
     });

     const OPENROUTER_API_KEY = process.env.
     OPENROUTER_API_KEY;
     const OPENROUTER_MODEL = process.env.OPENROUTER_MODEL ||
     "anthropic/claude-sonnet-4";

     const conversationHistory = new Map();

     function getHistory(channelId) {
       if (!conversationHistory.has(channelId)) {
         conversationHistory.set(channelId, []);
       }
       return conversationHistory.get(channelId);
     }

     async function getAIResponse(channelId, userMessage) {
       const history = getHistory(channelId);
       history.push({ role: "user", content: userMessage });
       if (history.length > 20) {
         history.splice(0, history.length - 20);                
       }
const response = await fetch("https://openrouter.ai/
     api/v1/chat/completions", {
         method: "POST",
         headers: {
           "Content-Type": "application/json",
           Authorization: "Bearer " + OPENROUTER_API_KEY,
         },
         body: JSON.stringify({
           model: OPENROUTER_MODEL,
           messages: history,
           max_tokens: 2000,
         }),
       });

       if (!response.ok) {
         const err = await response.text();
         throw new Error("OpenRouter error " + response.
     status + ": " + err);
       }

       const data = await response.json();
       const assistantMessage = data.choices[0].message.
     content;
       history.push({ role: "assistant", content:
     assistantMessage });
       return assistantMessage;
     }

     client.once("ready", () => {
       console.log("Bot is online as " + client.user.tag);
     });

     client.on("messageCreate", async (message) => {
       if (message.author.bot) return;
       const isMentioned = message.mentions.has(client.user);
       const isDM = !message.guild;
       if (!isMentioned && !isDM) return;
       const content = message.content.replace(/<@!?\d+>/g,
     "").trim();
       if (!content) {
         await message.reply("Hey! Mention me or DM me to
     chat.");
         return;
       }
	try {
         await message.channel.sendTyping();
         const thinkingMsg = await message.reply("Thinking...
     ");
         const response = await getAIResponse(message.
     channelId, content);
         if (response.length <= 2000) {
           await thinkingMsg.edit(response);
         } else {
           await thinkingMsg.delete();
           const chunks = response.match(/.{1,2000}/gs);
           for (const chunk of chunks) {
             await message.channel.send(chunk);
           }
         }
       } catch (error) {
         console.error("Error:", error.message);
         await message.reply("Error: " + error.message).catch(
     () => {});
       }
     });

     client.on("interactionCreate", async (interaction) => {
       if (!interaction.isChatInputCommand()) return;
       if (interaction.commandName === "reset") {
         conversationHistory.delete(interaction.channelId);
         await interaction.reply("Conversation history
     cleared!");
       }
       if (interaction.commandName === "model") {
         await interaction.reply("Current model: " +
     OPENROUTER_MODEL);
       }
     });
