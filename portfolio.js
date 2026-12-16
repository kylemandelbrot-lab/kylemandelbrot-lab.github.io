
// ── TYPEWRITER ──
const TW_PHRASES = [
  'Economics & Statistics Student',
  'Entrepreneur',
  'Financial Markets Enthusiast',
  'Data Analyst',
  'Startup Co-Founder',
];
const twEl = document.getElementById('tw-text');
const twPrefix = document.querySelector('.tw-prefix');
let twPhrase = 0, twChar = 0, twDeleting = false;
function typewrite() {
  const phrase = TW_PHRASES[twPhrase];
  twPrefix.textContent = /^[AEIOU]/i.test(phrase) ? "I'm an" : "I'm a";
  if (!twDeleting) {
    twEl.textContent = phrase.slice(0, ++twChar);
    if (twChar === phrase.length) { setTimeout(() => { twDeleting = true; typewrite(); }, 1800); return; }
    setTimeout(typewrite, 68);
  } else {
    twEl.textContent = phrase.slice(0, --twChar);
    if (twChar === 0) { twDeleting = false; twPhrase = (twPhrase + 1) % TW_PHRASES.length; setTimeout(typewrite, 400); return; }
    setTimeout(typewrite, 38);
  }
}
if (matchMedia('(prefers-reduced-motion: reduce)').matches) { twPrefix.textContent = "I'm an"; twEl.textContent = TW_PHRASES[0]; } else typewrite();

