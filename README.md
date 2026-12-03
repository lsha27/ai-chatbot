# AI Chatbot (Next.js + LangChain.js + Groq)

A general-purpose chatbot built with Next.js, React, Tailwind CSS and LangChain.js.

## Features
- LangChain.js chain: prompt template, Groq chat model, string output parser
- System prompt that defines the chatbot's behaviour
- Conversation history within the current chat
- Streaming replies rendered with Markdown
- Loading indicator and API error handling with a Retry button
- API key stored in environment variables

## Setup
1. `npm install`
2. Create `.env.local` with `GROQ_API_KEY=your_key_here`
3. `npm run dev`, then open http://localhost:3000

## Screenshots
![Empty state](screenshots/empty.png)
![Chat with Markdown and memory](screenshots/chat.png)
![Error handling](screenshots/error.png)