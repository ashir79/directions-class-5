// Application Logic for Directions and Sub-Directions Website

// Directions Data
const DIRECTIONS_DATA = {
  "N": { id: "N", nameMl: "വടക്ക്", nameEn: "North", romanized: "Vadakku", angle: 0, category: "dir", gridPos: { r: 0, c: 1 } },
  "NE": { id: "NE", nameMl: "വടക്ക്-കിഴക്ക്", nameEn: "North East", romanized: "Vadakku-Kizhakku", angle: 45, category: "subdir", gridPos: { r: 0, c: 2 } },
  "E": { id: "E", nameMl: "കിഴക്ക്", nameEn: "East", romanized: "Kizhakku", angle: 90, category: "dir", gridPos: { r: 1, c: 2 } },
  "SE": { id: "SE", nameMl: "തെക്ക്-കിഴക്ക്", nameEn: "South East", romanized: "Thekku-Kizhakku", angle: 135, category: "subdir", gridPos: { r: 2, c: 2 } },
  "S": { id: "S", nameMl: "തെക്ക്", nameEn: "South", romanized: "Thekku", angle: 180, category: "dir", gridPos: { r: 2, c: 1 } },
  "SW": { id: "SW", nameMl: "തെക്ക്-പടിഞ്ഞാറ്", nameEn: "South West", romanized: "Thekku-Padinjaru", angle: 225, category: "subdir", gridPos: { r: 2, c: 0 } },
  "W": { id: "W", nameMl: "പടിഞ്ഞാറ്", nameEn: "West", romanized: "Padinjaru", angle: 270, category: "dir", gridPos: { r: 1, c: 0 } },
  "NW": { id: "NW", nameMl: "വടക്ക്-പടിഞ്ഞാറ്", nameEn: "North West", romanized: "Vadakku-Padinjaru", angle: 315, category: "subdir", gridPos: { r: 0, c: 0 } },
  "CENTER": { id: "CENTER", nameMl: "കേന്ദ്രം", nameEn: "Center (Location)", romanized: "Kendram", angle: 0, category: "center", gridPos: { r: 1, c: 1 } }
};

// Custom English TTS phonetic spelling dictionary for Malayalam directions (Secondary Fallback)
const ENGLISH_FALLBACK_PHONETICS = {
  "N": "Vah-duck",
  "NE": "Vah-duck Kee-zhuh-kuh",
  "E": "Kee-zhuh-kuh",
  "SE": "Thekk Kee-zhuh-kuh",
  "S": "Thekk",
  "SW": "Thekk Pah-dhin-jah-ruh",
  "W": "Pah-dhin-jah-ruh",
  "NW": "Vah-duck Pah-dhin-jah-ruh",
  "CENTER": "Khen-dhram"
};

// Ordered active lists for easy navigation
const CATEGORY_LISTS = {
  "dir": ["N", "E", "S", "W"],
  "subdir": ["NW", "NE", "SE", "SW"]
};

// Map abbreviations to Direction IDs
const ABBREVIATION_MAP = {
  "n": "N",
  "ne": "NE",
  "e": "E",
  "se": "SE",
  "s": "S",
  "sw": "SW",
  "w": "W",
  "nw": "NW",
  "c": "CENTER",
  "center": "CENTER",
  "north": "N",
  "northeast": "NE",
  "east": "E",
  "southeast": "SE",
  "south": "S",
  "southwest": "SW",
  "west": "W",
  "northwest": "NW"
};

// Application State
const state = {
  activeCategory: "dir", // "dir" or "subdir"
  activeShape: "circle",  // "circle" or "square"
  selectedId: "N",       // Current selected direction ID
  speechLang: "both",    // "both", "ml", or "en"
  speechRate: 1.0,       // Speech speed rate
  autoSound: true,       // Read aloud automatically on focus/hover/select
  highContrast: false,   // High contrast toggle
  selectedVoice: "auto"  // Voice selection name/URI
};

// Web Audio API Context for instant synth sounds
let audioCtx = null;

// Global buffer for keyboard-only quick typing
let globalKeyBuffer = "";
let globalKeyBufferTimeout = null;

// Audio element to play native Malayalam recording files
let activeAudio = null;

// Initialize Web Audio API on first user interaction
function initAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
}

// Play a pleasant synthesizer beep for immediate audio feedback
function playSynthBeep(type = 'select') {
  initAudio();
  if (!audioCtx) return;
  
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }

  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  
  const now = audioCtx.currentTime;
  
  if (type === 'select') {
    osc.type = 'sine';
    const freq = state.activeCategory === 'dir' ? 440 : 554.37;
    osc.frequency.setValueAtTime(freq, now);
    
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.2, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
    
    osc.start(now);
    osc.stop(now + 0.4);
  } else if (type === 'focus') {
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(600, now);
    osc.frequency.exponentialRampToValueAtTime(200, now + 0.05);
    
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    
    osc.start(now);
    osc.stop(now + 0.1);
  } else if (type === 'disabled') {
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(120, now);
    
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.05, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
    
    osc.start(now);
    osc.stop(now + 0.2);
  }
}

// Text to Speech Engine (Web Speech API)
let voices = [];
function populateVoices() {
  if (typeof speechSynthesis === 'undefined') return;
  
  voices = speechSynthesis.getVoices();
  const voiceSelect = document.getElementById("select-voice");
  if (!voiceSelect) return;
  
  voiceSelect.innerHTML = '<option value="auto">ലഭ്യമായ മികച്ച ശബ്ദം (Auto Select)</option>';
  
  const sortedVoices = [...voices].sort((a, b) => {
    const aMl = a.lang.toLowerCase().startsWith('ml') || a.name.toLowerCase().includes('malayalam');
    const bMl = b.lang.toLowerCase().startsWith('ml') || b.name.toLowerCase().includes('malayalam');
    if (aMl && !bMl) return -1;
    if (!aMl && bMl) return 1;
    
    const aEn = a.lang.toLowerCase().startsWith('en') || a.name.toLowerCase().includes('english');
    const bEn = b.lang.toLowerCase().startsWith('en') || b.name.toLowerCase().includes('english');
    if (aEn && !bEn) return -1;
    if (!aEn && bEn) return 1;
    
    return a.name.localeCompare(b.name);
  });

  sortedVoices.forEach(voice => {
    const option = document.createElement("option");
    option.value = voice.name;
    option.textContent = `${voice.name} (${voice.lang})`;
    if (voice.lang.toLowerCase().startsWith('ml') || voice.name.toLowerCase().includes('malayalam')) {
      option.textContent += ' 🌟';
    }
    voiceSelect.appendChild(option);
  });
}

if (typeof speechSynthesis !== 'undefined' && speechSynthesis.onvoiceschanged !== undefined) {
  speechSynthesis.onvoiceschanged = populateVoices;
}

// Basic speech trigger
function speakText(text, langCode) {
  if (typeof speechSynthesis === 'undefined') return;
  
  speechSynthesis.cancel();
  
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = state.speechRate;
  
  if (state.selectedVoice !== 'auto') {
    const matchingVoice = voices.find(v => v.name === state.selectedVoice);
    if (matchingVoice) utterance.voice = matchingVoice;
  } else {
    const langPrefix = langCode.split('-')[0];
    const preferredVoice = voices.find(v => v.lang.toLowerCase().startsWith(langPrefix) || v.name.toLowerCase().includes(langPrefix === 'ml' ? 'malayalam' : 'english'));
    if (preferredVoice) utterance.voice = preferredVoice;
  }
  
  utterance.lang = langCode;
  speechSynthesis.speak(utterance);
}

// Speak English text safely using native English voice
function speakEnglish(text) {
  if (typeof speechSynthesis === 'undefined') return;
  
  const enVoice = voices.find(v => 
    v.lang.toLowerCase().startsWith('en') || 
    v.name.toLowerCase().includes('english')
  );
  const utterance = new SpeechSynthesisUtterance(text);
  if (enVoice) utterance.voice = enVoice;
  utterance.lang = "en-US";
  utterance.rate = state.speechRate;
  speechSynthesis.speak(utterance);
}

// Fallback SpeechSynthesis for Malayalam if the pre-recorded audio file fails to load
function speakMalayalamFallback(id, text) {
  if (typeof speechSynthesis === 'undefined') return;
  
  const mlVoice = voices.find(v => 
    v.lang.toLowerCase().startsWith('ml') || 
    v.name.toLowerCase().includes('malayalam')
  );
  
  if (mlVoice) {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = mlVoice;
    utterance.lang = "ml-IN";
    utterance.rate = state.speechRate;
    speechSynthesis.speak(utterance);
  } else {
    // Secondary fallback: speak custom comfortable phonetic spelling using the English voice
    const enVoice = voices.find(v => 
      v.lang.toLowerCase().startsWith('en') || 
      v.name.toLowerCase().includes('english')
    );
    const phoneticText = ENGLISH_FALLBACK_PHONETICS[id] || text;
    const utterance = new SpeechSynthesisUtterance(phoneticText);
    if (enVoice) utterance.voice = enVoice;
    utterance.lang = "en-US";
    utterance.rate = state.speechRate;
    speechSynthesis.speak(utterance);
  }
}

// Speak details of selected direction
// Playing pre-recorded human Malayalam files by default (Sounds 100% like a Malayali)
function speakDirection(id) {
  const dir = DIRECTIONS_DATA[id];
  if (!dir) return;
  
  // 1. Cancel speech synthesis
  if (typeof speechSynthesis !== 'undefined') {
    speechSynthesis.cancel();
  }
  
  // 2. Stop any currently playing audio file
  if (activeAudio) {
    activeAudio.pause();
    activeAudio.currentTime = 0;
    activeAudio = null;
  }

  const textEn = dir.nameEn;
  
  if (state.speechLang === 'en') {
    // English only: use standard speech synthesis
    speakEnglish(textEn);
  } else {
    // Malayalam only OR Bilingual: Play native pre-recorded Malayalam MP3 audio file!
    const audioPath = `audio/${id}.mp3`;
    activeAudio = new Audio(audioPath);
    activeAudio.playbackRate = state.speechRate;
    
    // Fallback if local MP3 is missing or blocked
    activeAudio.addEventListener('error', (e) => {
      console.warn("Audio file failed to load, falling back to TTS:", e);
      if (state.speechLang === 'ml') {
        speakMalayalamFallback(id, dir.nameMl);
      } else {
        speakMalayalamFallback(id, dir.nameMl);
        // Wait and say English translation
        setTimeout(() => speakEnglish(textEn), 1000);
      }
    });

    if (state.speechLang === 'both') {
      activeAudio.addEventListener('ended', () => {
        speakEnglish(textEn);
        activeAudio = null;
      });
    } else {
      activeAudio.addEventListener('ended', () => {
        activeAudio = null;
      });
    }
    
    activeAudio.play().catch(err => {
      console.error("Autoplay failed, falling back to speech synthesis:", err);
      if (state.speechLang === 'ml') {
        speakMalayalamFallback(id, dir.nameMl);
      } else {
        speakMalayalamFallback(id, dir.nameMl);
        speakEnglish(textEn);
      }
    });
  }
}

// Update DOM elements when state changes
function updateUI() {
  const dir = DIRECTIONS_DATA[state.selectedId];
  if (!dir) return;
  
  // Update selected info card text
  document.getElementById("info-title-ml").textContent = dir.nameMl;
  document.getElementById("info-title-en").textContent = dir.nameEn;
  document.getElementById("info-romanized").textContent = dir.romanized;
  document.getElementById("info-category").textContent = 
    state.activeCategory === 'dir' ? "ദിക്ക് (Direction)" : "ഉപദിക്ക് (Sub-Direction)";
  
  // Update arrow indicator
  const arrow = document.getElementById("info-arrow");
  if (dir.id === 'CENTER') {
    arrow.textContent = "🏠";
    arrow.style.transform = "rotate(0deg)";
  } else {
    arrow.textContent = "↑";
    arrow.style.transform = `rotate(${dir.angle}deg)`;
  }
  
  // Update SVG needles rotation
  const needleNorth = document.getElementById("needle-north");
  const needleSouth = document.getElementById("needle-south");
  if (dir.id !== 'CENTER') {
    needleNorth.setAttribute("transform", `rotate(${dir.angle})`);
    needleSouth.setAttribute("transform", `rotate(${dir.angle})`);
  }
  
  // Highlight Circle layout SVG elements
  document.querySelectorAll(".compass-sector").forEach(el => {
    el.classList.remove("selected");
  });
  const sectorEl = document.getElementById(`sector-${dir.id}`);
  if (sectorEl) {
    sectorEl.classList.add("selected");
    
    document.querySelectorAll(".compass-sector").forEach(el => {
      const isDir = el.classList.contains("active-in-dir");
      const isSub = el.classList.contains("active-in-subdir");
      
      if (state.activeCategory === 'dir') {
        el.setAttribute("aria-disabled", isDir ? "false" : "true");
        el.setAttribute("tabindex", (el.id === `sector-${state.selectedId}`) ? "0" : "-1");
      } else {
        el.setAttribute("aria-disabled", isSub ? "false" : "true");
        el.setAttribute("tabindex", (el.id === `sector-${state.selectedId}`) ? "0" : "-1");
      }
    });
  }
  
  // Highlight Square layout grid cells
  document.querySelectorAll(".grid-cell").forEach(el => {
    el.classList.remove("selected");
    el.classList.remove("disabled");
    el.setAttribute("aria-selected", "false");
    
    const cellId = el.id.replace("cell-", "");
    const cellData = DIRECTIONS_DATA[cellId];
    
    if (cellId !== 'CENTER') {
      if (state.activeCategory === 'dir' && cellData.category === 'subdir') {
        el.classList.add("disabled");
        el.setAttribute("aria-disabled", "true");
        el.setAttribute("tabindex", "-1");
      } else if (state.activeCategory === 'subdir' && cellData.category === 'dir') {
        el.classList.add("disabled");
        el.setAttribute("aria-disabled", "true");
        el.setAttribute("tabindex", "-1");
      } else {
        el.setAttribute("aria-disabled", "false");
        el.setAttribute("tabindex", (cellId === state.selectedId) ? "0" : "-1");
      }
    } else {
      el.setAttribute("tabindex", (cellId === state.selectedId) ? "0" : "-1");
    }
  });
  
  const cellEl = document.getElementById(`cell-${dir.id}`);
  if (cellEl) {
    cellEl.classList.add("selected");
    cellEl.setAttribute("aria-selected", "true");
  }

  // Highlight the corresponding Direction Select Button in the left panel
  document.querySelectorAll(".dir-select-btn").forEach(btn => {
    btn.classList.toggle("selected", btn.dataset.dir === dir.id);
  });
}

// Select a direction
function selectDirection(id, speak = true) {
  const targetDir = DIRECTIONS_DATA[id];
  if (!targetDir) return;

  // Auto-switch categories if the selected direction category doesn't match current
  if (targetDir.category !== 'center' && targetDir.category !== state.activeCategory) {
    setCategory(targetDir.category);
  }

  state.selectedId = id;
  updateUI();
  
  if (speak && state.autoSound) {
    speakDirection(id);
  }
}

// Set Active Category (Tab: dir or subdir)
function setCategory(category) {
  state.activeCategory = category;
  
  if (category === 'subdir') {
    document.body.classList.add("mode-subdir");
    document.documentElement.style.setProperty('--active-accent', 'var(--accent-subdir)');
    document.documentElement.style.setProperty('--active-accent-rgb', 'var(--accent-subdir-rgb)');
    
    document.getElementById("group-dirs").style.display = "none";
    document.getElementById("group-subdirs").style.display = "grid";
  } else {
    document.body.classList.remove("mode-subdir");
    document.documentElement.style.setProperty('--active-accent', 'var(--accent-dir)');
    document.documentElement.style.setProperty('--active-accent-rgb', 'var(--accent-dir-rgb)');
    
    document.getElementById("group-dirs").style.display = "grid";
    document.getElementById("group-subdirs").style.display = "none";
  }
  
  document.querySelectorAll(".tab-button").forEach(btn => {
    const isActive = btn.id === `tab-${category === 'dir' ? 'directions' : 'subdirections'}`;
    btn.classList.toggle("active", isActive);
    btn.setAttribute("aria-selected", isActive ? "true" : "false");
    btn.setAttribute("tabindex", isActive ? "0" : "-1");
  });
  
  const defaultId = CATEGORY_LISTS[category][0];
  if (!CATEGORY_LISTS[category].includes(state.selectedId) && state.selectedId !== 'CENTER') {
    selectDirection(defaultId, false);
  } else {
    updateUI();
  }
}

// Set Active Visual Shape (circle or square)
function setShape(shape) {
  state.activeShape = shape;
  
  document.getElementById("btn-shape-circle").classList.toggle("active", shape === 'circle');
  document.getElementById("btn-shape-circle").setAttribute("aria-checked", shape === 'circle' ? "true" : "false");
  document.getElementById("btn-shape-circle").setAttribute("tabindex", shape === 'circle' ? "0" : "-1");
  
  document.getElementById("btn-shape-square").classList.toggle("active", shape === 'square');
  document.getElementById("btn-shape-square").setAttribute("aria-checked", shape === 'square' ? "true" : "false");
  document.getElementById("btn-shape-square").setAttribute("tabindex", shape === 'square' ? "0" : "-1");
  
  document.getElementById("layout-circle").classList.toggle("active", shape === 'circle');
  document.getElementById("layout-square").classList.toggle("active", shape === 'square');
}

// Focus the currently selected item in the Left Panel direction button row (primary keyboard anchor)
function focusCurrentElement() {
  const btn = document.querySelector(`.dir-select-btn[data-dir="${state.selectedId}"]`);
  if (btn && btn.offsetParent !== null) {
    btn.focus();
  } else if (state.selectedId === 'CENTER') {
    const cell = document.getElementById("cell-CENTER");
    if (cell) cell.focus();
  }
}

// Handle 2D Grid Keyboard navigation on the Board
function handleGridKeyboard(e) {
  const currentPos = DIRECTIONS_DATA[state.selectedId].gridPos;
  let r = currentPos.r;
  let c = currentPos.c;
  
  switch(e.key) {
    case 'ArrowUp':
      r = Math.max(0, r - 1);
      break;
    case 'ArrowDown':
      r = Math.min(2, r + 1);
      break;
    case 'ArrowLeft':
      c = Math.max(0, c - 1);
      break;
    case 'ArrowRight':
      c = Math.min(2, c + 1);
      break;
    default:
      return;
  }
  
  e.preventDefault();
  
  const targetId = Object.keys(DIRECTIONS_DATA).find(key => {
    const pos = DIRECTIONS_DATA[key].gridPos;
    return pos.r === r && pos.c === c;
  });
  
  if (targetId) {
    const targetCell = DIRECTIONS_DATA[targetId];
    if (targetId === 'CENTER') {
      playSynthBeep('select');
      selectDirection('CENTER', true);
      const cell = document.getElementById("cell-CENTER");
      if (cell) cell.focus();
    } else if (targetCell.category === state.activeCategory) {
      playSynthBeep('focus');
      selectDirection(targetId, true);
      focusCurrentElement();
    } else {
      playSynthBeep('disabled');
      speakMalayalamFallback(targetId, `${targetCell.nameMl} - ഇപ്പോൾ ലഭ്യമല്ല`);
    }
  }
}

// Handle circular keyboard navigation on the SVG Board
function handleCircleKeyboard(e) {
  const list = CATEGORY_LISTS[state.activeCategory];
  const currentIndex = list.indexOf(state.selectedId);
  let nextIndex = currentIndex;
  
  switch(e.key) {
    case 'ArrowRight':
    case 'ArrowDown':
      nextIndex = (currentIndex + 1) % list.length;
      break;
    case 'ArrowLeft':
    case 'ArrowUp':
      nextIndex = (currentIndex - 1 + list.length) % list.length;
      break;
    default:
      return;
  }
  
  e.preventDefault();
  playSynthBeep('focus');
  selectDirection(list[nextIndex], true);
}

// Submit search / jump input
function submitQuickJump() {
  const inputEl = document.getElementById("input-quick-jump");
  const errorAnnounce = document.getElementById("quick-jump-announcement");
  const rawText = inputEl.value.trim().toLowerCase().replace(/\s+/g, '');
  
  if (!rawText) return;
  
  const targetId = ABBREVIATION_MAP[rawText];
  
  if (targetId) {
    playSynthBeep('select');
    selectDirection(targetId, true);
    inputEl.value = "";
    errorAnnounce.textContent = `${DIRECTIONS_DATA[targetId].nameMl} തിരഞ്ഞെടുത്തു`;
    
    setTimeout(() => {
      focusCurrentElement();
    }, 100);
  } else {
    playSynthBeep('disabled');
    errorAnnounce.textContent = "തെറ്റായ അക്ഷരം, വീണ്ടും ശ്രമിക്കുക";
    inputEl.select();
  }
}

// Fullscreen API Helper
function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen().catch(err => {
      playSynthBeep('disabled');
      console.error(`Error enabling fullscreen: ${err.message}`);
    });
  } else {
    document.exitFullscreen().catch(err => {
      console.error(`Error exiting fullscreen: ${err.message}`);
    });
  }
}

// SETUP EVENT LISTENERS
document.addEventListener("DOMContentLoaded", () => {
  
  // Fullscreen state change listener
  document.addEventListener("fullscreenchange", () => {
    playSynthBeep('select');
    if (document.fullscreenElement) {
      speakMalayalamFallback("CENTER", "ഫുൾസ്ക്രീൻ സജീവമാക്കി");
    } else {
      speakMalayalamFallback("CENTER", "ഫുൾസ്ക്രീൻ റദ്ദാക്കി");
    }
  });

  // Category Tabs Events
  document.getElementById("tab-directions").addEventListener("click", () => {
    playSynthBeep('select');
    setCategory('dir');
  });
  
  document.getElementById("tab-subdirections").addEventListener("click", () => {
    playSynthBeep('select');
    setCategory('subdir');
  });

  // Direction Selection Buttons (Left Panel)
  document.querySelectorAll(".dir-select-btn").forEach(btn => {
    btn.addEventListener("focus", () => {
      const dirId = btn.dataset.dir;
      if (state.selectedId !== dirId) {
        playSynthBeep('focus');
        selectDirection(dirId, true);
      }
    });

    btn.addEventListener("click", () => {
      const dirId = btn.dataset.dir;
      playSynthBeep('select');
      selectDirection(dirId, true);
    });
  });
  
  // Shapes Toggle Events
  document.getElementById("btn-shape-circle").addEventListener("click", () => {
    playSynthBeep('select');
    setShape('circle');
  });
  
  document.getElementById("btn-shape-square").addEventListener("click", () => {
    playSynthBeep('select');
    setShape('square');
  });
  
  // High Contrast toggle
  const contrastBtn = document.getElementById("btn-contrast");
  contrastBtn.addEventListener("click", () => {
    state.highContrast = !state.highContrast;
    document.body.classList.toggle("high-contrast", state.highContrast);
    contrastBtn.setAttribute("aria-pressed", state.highContrast ? "true" : "false");
    contrastBtn.classList.toggle("active", state.highContrast);
    playSynthBeep('select');
    
    const modeName = state.highContrast ? "ഉയർന്ന കോൺട്രാസ്റ്റ് ഓൺ" : "ഉയർന്ന കോൺട്രാസ്റ്റ് ഓഫ്";
    speakMalayalamFallback("CENTER", modeName);
  });
  
  // Auto Sound Readaloud toggle
  const soundBtn = document.getElementById("btn-readaloud-toggle");
  soundBtn.addEventListener("click", () => {
    state.autoSound = !state.autoSound;
    soundBtn.setAttribute("aria-pressed", state.autoSound ? "true" : "false");
    soundBtn.classList.toggle("active", state.autoSound);
    soundBtn.querySelector(".text").textContent = state.autoSound ? "ഓട്ടോ ശബ്ദം: ഓൺ (Auto Sound: ON)" : "ഓട്ടോ ശബ്ദം: ഓഫ് (Auto Sound: OFF)";
    playSynthBeep('select');
    
    const soundAnnounce = state.autoSound ? "ഓട്ടോമാറ്റിക് ശബ്ദം സജീവമാക്കി" : "ശബ്ദസഹായം നിർത്തിവെച്ചു";
    speakMalayalamFallback("CENTER", soundAnnounce);
  });
  
  // Voice selection events
  document.getElementById("select-voice").addEventListener("change", (e) => {
    state.selectedVoice = e.target.value;
    playSynthBeep('select');
    speakMalayalamFallback("CENTER", "ശബ്ദം മാറ്റിയിരിക്കുന്നു");
  });
  
  document.getElementById("select-speech-lang").addEventListener("change", (e) => {
    state.speechLang = e.target.value;
    playSynthBeep('select');
    speakMalayalamFallback("CENTER", "ഭാഷ ക്രമീകരിച്ചു");
  });
  
  const rateRange = document.getElementById("range-speech-rate");
  rateRange.addEventListener("input", (e) => {
    state.speechRate = parseFloat(e.target.value);
    document.getElementById("rate-val").textContent = state.speechRate.toFixed(1);
  });
  rateRange.addEventListener("change", () => {
    speakMalayalamFallback("CENTER", "വേഗത മാറ്റിയിരിക്കുന്നു");
  });

  // Re-speak selected direction
  document.getElementById("btn-speak-again").addEventListener("click", () => {
    playSynthBeep('select');
    speakDirection(state.selectedId);
  });

  // Quick Jump Input Events
  const quickJumpInput = document.getElementById("input-quick-jump");
  const quickJumpSubmitBtn = document.getElementById("btn-quick-jump-submit");

  quickJumpInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      submitQuickJump();
    }
  });

  quickJumpSubmitBtn.addEventListener("click", () => {
    submitQuickJump();
  });
  
  // SVG Graphic Wedges click & keyboard navigation (optional direct board navigation)
  document.querySelectorAll(".compass-sector").forEach(sector => {
    sector.addEventListener("click", (e) => {
      const id = sector.id.replace("sector-", "");
      const isSub = sector.classList.contains("active-in-subdir");
      if (state.activeCategory === 'dir' && isSub) {
        playSynthBeep('disabled');
        return;
      }
      if (state.activeCategory === 'subdir' && !isSub) {
        playSynthBeep('disabled');
        return;
      }
      playSynthBeep('select');
      selectDirection(id, true);
    });
    
    sector.addEventListener("keydown", (e) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        const id = sector.id.replace("sector-", "");
        playSynthBeep('select');
        selectDirection(id, true);
      } else {
        handleCircleKeyboard(e);
      }
    });

    sector.addEventListener("mouseenter", () => {
      const id = sector.id.replace("sector-", "");
      const isSub = sector.classList.contains("active-in-subdir");
      if (state.activeCategory === 'dir' && isSub) return;
      if (state.activeCategory === 'subdir' && !isSub) return;
      if (state.autoSound && id !== state.selectedId) {
        playSynthBeep('focus');
      }
    });
  });

  // Square Grid visual cells click & keyboard navigation (optional direct board navigation)
  document.querySelectorAll(".grid-cell").forEach(cell => {
    cell.addEventListener("click", () => {
      const id = cell.id.replace("cell-", "");
      if (cell.classList.contains("disabled")) {
        playSynthBeep('disabled');
        return;
      }
      playSynthBeep('select');
      selectDirection(id, true);
    });
    
    cell.addEventListener("keydown", (e) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        const id = cell.id.replace("cell-", "");
        if (cell.classList.contains("disabled")) {
          playSynthBeep('disabled');
          return;
        }
        playSynthBeep('select');
        selectDirection(id, true);
      } else {
        handleGridKeyboard(e);
      }
    });
  });
  
  // GLOBAL KEYBOARD KEY BUFFER & HOTKEYS FOR ACCESSIBILITY (Type anywhere shortcuts)
  document.addEventListener("keydown", (e) => {
    if (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'SELECT') {
      return;
    }

    const key = e.key.toLowerCase();

    // 1. Alt Navigation Shortcuts
    if (e.altKey) {
      if (key === 'd') {
        e.preventDefault();
        setCategory('dir');
        speakMalayalamFallback("CENTER", "ദിക്കുകൾ വിഭാഗം");
        setTimeout(() => focusCurrentElement(), 100);
      } else if (key === 'u') {
        e.preventDefault();
        setCategory('subdir');
        speakMalayalamFallback("CENTER", "ഉപദിക്കുകൾ വിഭാഗം");
        setTimeout(() => focusCurrentElement(), 100);
      } else if (key === 'c') {
        e.preventDefault();
        setShape('circle');
        speakMalayalamFallback("CENTER", "സർക്കിൾ മാതൃക");
      } else if (key === 's') {
        e.preventDefault();
        setShape('square');
        speakMalayalamFallback("CENTER", "ഗ്രിഡ് മാതൃക");
      } else if (key === 'h') {
        e.preventDefault();
        contrastBtn.click();
      }
      return;
    }

    // 2. Fullscreen hotkey: press 'F' to toggle fullscreen
    if (key === 'f' && !e.altKey && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      toggleFullscreen();
      return;
    }

    // 3. Global alphabet key buffering (Type NW, S etc. then Enter)
    if (/^[a-zA-Z]$/.test(e.key)) {
      if (globalKeyBufferTimeout) {
        clearTimeout(globalKeyBufferTimeout);
      }

      globalKeyBuffer += key;
      playSynthBeep('focus'); // Keyboard tick sounds only

      globalKeyBufferTimeout = setTimeout(() => {
        globalKeyBuffer = "";
      }, 3000);
    } 
    
    // Enter validates global buffer and selects target (speaking only the final word)
    else if (e.key === "Enter" && globalKeyBuffer.length > 0) {
      e.preventDefault();
      const targetId = ABBREVIATION_MAP[globalKeyBuffer];
      
      if (targetId) {
        playSynthBeep('select');
        selectDirection(targetId, true);
        
        setTimeout(() => {
          focusCurrentElement();
        }, 100);
      } else {
        playSynthBeep('disabled');
      }
      
      globalKeyBuffer = "";
    } 
    
    // Backspace / Escape clears buffer (silent, no screen reader interference)
    else if (e.key === "Escape" || e.key === "Backspace") {
      if (globalKeyBuffer.length > 0) {
        globalKeyBuffer = "";
        playSynthBeep('disabled');
      }
    }
  });

  // INITIAL SETUP RUN
  setTimeout(() => {
    populateVoices();
  }, 100);

  setCategory('dir');
  setShape('circle');
});
