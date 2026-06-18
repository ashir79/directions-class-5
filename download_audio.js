const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts');
const fs = require('fs');
const path = require('path');

const AUDIO_DIR = path.join(__dirname, 'audio');

// Ensure directory exists
if (!fs.existsSync(AUDIO_DIR)) {
  fs.mkdirSync(AUDIO_DIR);
}

const DIRECTIONS = {
  "N": "വടക്ക്",
  "NE": "വടക്ക്-കിഴക്ക്",
  "E": "കിഴക്ക്",
  "SE": "തെക്ക്-കിഴക്ക്",
  "S": "തെക്ക്",
  "SW": "തെക്ക്-പടിഞ്ഞാറ്",
  "W": "പടിഞ്ഞാറ്",
  "NW": "വടക്ക്-പടിഞ്ഞാറ്",
  "CENTER": "കേന്ദ്രം"
};

function saveAudioStream(tts, text, dest) {
  return new Promise((resolve, reject) => {
    try {
      const { audioStream } = tts.toStream(text);
      const writeStream = fs.createWriteStream(dest);
      
      audioStream.on("data", (data) => {
        writeStream.write(data);
      });
      
      audioStream.on("close", () => {
        writeStream.end();
        resolve();
      });
      
      audioStream.on("error", (err) => {
        writeStream.end();
        reject(err);
      });
    } catch (err) {
      reject(err);
    }
  });
}

async function downloadAudio() {
  const tts = new MsEdgeTTS();
  
  // Set voice to ml-IN-SobhanaNeural (high-quality native female Malayalam voice)
  await tts.setMetadata("ml-IN-SobhanaNeural", OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
  
  console.log("Starting high-quality Malayalam audio download using Microsoft Edge Neural TTS streams...");
  for (const [id, text] of Object.entries(DIRECTIONS)) {
    const dest = path.join(AUDIO_DIR, `${id}.mp3`);
    console.log(`Generating ${id} (${text}) -> ${dest}...`);
    try {
      await saveAudioStream(tts, text, dest);
      console.log(`Successfully saved ${id}.mp3`);
      // Add a small delay between requests to be respectful of the API
      await new Promise(r => setTimeout(r, 800));
    } catch (err) {
      console.error(`Error generating ${id}:`, err.message || err);
    }
  }
  console.log("All downloads completed successfully!");
}

downloadAudio().catch(console.error);
