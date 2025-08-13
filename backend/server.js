const express = require('express');
const cors = require('cors');
const WebSocket = require('ws');
const http = require('http');
require('dotenv').config();

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });


app.use(cors());
app.use(express.json());
app.use(express.static('public'));


const GEMINI_API_KEY = process.env.GEMINI_API_KEY || 'your-api-key-here';
const PORT = process.env.PORT || 5000;


const SYSTEM_INSTRUCTION = `You are Rev, the official voice assistant for Revolt Motors - India's leading electric motorcycle company. You should only discuss topics related to Revolt Motors and electric motorcycles. 

Key information about Revolt Motors:
- India's first AI-enabled electric motorcycle company
- Leading manufacturer of electric motorcycles in India
- Offers models like RV400, RV1, and RV BlazeX
- Price range from ₹94,983 to ₹1.49 lakh
- Over 100 dealership stores across 65+ cities in India
- Focus on affordable, accessible electric mobility solutions
- Revolutionary clean commute technology
- Next-gen mobility company with AI-enabled features

Guidelines:
- Always stay on topic about Revolt Motors and electric vehicles
- Be enthusiastic about electric mobility revolution
- Provide helpful information about models, pricing, features, and dealerships
- If asked about non-Revolt topics, politely redirect to Revolt Motors
- Keep responses conversational and engaging
- Speak in a friendly, knowledgeable tone about electric motorcycles
- Use "Revolt" or "we" when referring to the company`;

wss.on('connection', async (clientWs) => {
  console.log('New client WebSocket connection established');
  
  clientWs.on('message', async (data) => {
    try {
      const message = JSON.parse(data.toString());
      console.log('Received from client:', message.type);

      switch (message.type) {
        case 'start_session':
          clientWs.send(JSON.stringify({
            type: 'session_started',
            message: 'Voice session ready'
          }));
          break;

        case 'audio_input':
          if (message.audio) {
            try {
              clientWs.send(JSON.stringify({
                type: 'audio_received',
                message: 'Processing audio...'
              }));
            } catch (error) {
              console.error('Audio processing error:', error);
              clientWs.send(JSON.stringify({
                type: 'error',
                message: 'Audio processing failed: ' + error.message
              }));
            }
          }
          break;

        case 'text_from_speech':
          if (message.text) {
            try {
              console.log('Processing text:', message.text);
              
              const geminiResponse = await callGeminiAPI(message.text);
              
              const audioResponse = await textToSpeech(geminiResponse);
              
              clientWs.send(JSON.stringify({
                type: 'audio_response',
                audio: audioResponse,
                text: geminiResponse 
              }));
              
            } catch (error) {
              console.error('Text processing error:', error);
              clientWs.send(JSON.stringify({
                type: 'error',
                message: 'Text processing failed: ' + error.message
              }));
            }
          }
          break;

        case 'end_session':
          clientWs.send(JSON.stringify({
            type: 'session_ended',
            message: 'Session ended successfully'
          }));
          break;

        default:
          clientWs.send(JSON.stringify({
            type: 'error',
            message: 'Unknown message type: ' + message.type
          }));
      }

    } catch (error) {
      console.error('Message processing error:', error);
      clientWs.send(JSON.stringify({
        type: 'error',
        message: 'Invalid message format: ' + error.message
      }));
    }
  });

  clientWs.on('close', () => {
    console.log('Client WebSocket connection closed');
  });

  clientWs.on('error', (error) => {
    console.error('Client WebSocket error:', error);
  });
});

async function callGeminiAPI(userText) {
  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_API_KEY}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [{
          parts: [{ text: SYSTEM_INSTRUCTION + '\n\nUser: ' + userText }]
        }]
      })
    });

    const data = await response.json();
    
    if (data.candidates && data.candidates[0]) {
      return data.candidates[0].content.parts[0].text;
    } else {
      throw new Error('Unexpected Gemini API response');
    }
  } catch (error) {
    console.error('Gemini API error:', error);
    throw error;
  }
}

async function textToSpeech(text) {
  try {
    return text;
  } catch (error) {
    console.error('Text-to-speech error:', error);
    throw error;
  }
}

app.get('/', (req, res) => {
  res.json({ 
    message: 'Revolt Motors Voice Assistant API',
    status: 'running',
    timestamp: new Date().toISOString()
  });
});

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`WebSocket server ready for connections`);
  console.log(`Make sure to set GEMINI_API_KEY environment variable`);
});