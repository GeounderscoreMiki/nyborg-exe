const fixed = (html, className = "") => ({ html, className });
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"
})[character]);

export const EASTER_EGGS = Object.freeze({
  whoami: (developer) => fixed(`<p>USER: ${escapeHtml(developer)}<br>ROLE: Geocacher<br>STATUS: Searching for satellites...</p>`),
  hidden: () => fixed("<p class=\"green-text\">THE BEST SECRETS ARE HIDDEN IN PLAIN SIGHT.</p>"),
  ftf: () => fixed("<p>FIRST TO FIND?<br>Less typing. More running!</p>"),
  travelbug: () => fixed("<div class=\"bug\" aria-hidden=\"true\">🪲</div><p>TRAVEL BUG DETECTED<br>TRACKING SIGNAL ACQUIRED<br>TRACKING CODE ENCRYPTED</p>"),
  sudo: (developer) => fixed(`<p class="error">CRITICAL SYSTEM FAILURE</p><p>DELETING ALL GEOCACHES...<br>10%... 50%... 99%...<br>JUST KIDDING ;)<br>Happy caching!<br>/${escapeHtml(developer)}</p>`),
  kalaallitnunaat: (developer) => fixed(`<p class="flag">🇬🇱</p><p>Kalaallit Nunaat<br>From Greenland with love.<br>Made by ${escapeHtml(developer)}</p>`),
  matrix: () => fixed("<p class=\"matrix-rain\" aria-label=\"Falling green terminal characters\">010101010101<br>101101001110<br>001011101001</p><pre class=\"matrix-binary\" aria-label=\"Binary ASCII code\">01001001 00100000 01001101 01000001 01000100 01000101 00100000\n01011001 01001111 01010101 00100000 01001100 01001111 01001111\n01001011 00100000 01010100 01001000 01001001 01010011 00100000\n01010101 01010000 00100000 01001100 01001111 01001100</pre>"),
  coffee: () => fixed("<div class=\"coffee\" aria-hidden=\"true\">☕</div><p>BREWING COFFEE...<br>CAFFEINE LEVEL: 100%<br>HACKER READY</p>"),
  dnf: () => fixed("<p>DID NOT FIND?<br>DNF IS NOT AN OPTION.<br>KEEP SEARCHING!</p>"),
  konami: () => fixed("<p class=\"confetti\">★ ◆ ★ ◆ ★</p><p>8-BIT SYSTEM ONLINE<br>POWER-UP ACQUIRED!</p>"),
  muggle: () => fixed("<p class=\"alert-flash\">WARNING!<br>MUGGLE DETECTED!<br>ACT NATURAL...</p>"),
  "42": () => fixed("<p>THE ANSWER TO LIFE,<br>THE UNIVERSE<br>AND GEOCACHING.</p>"),
  selfdestruct: () => fixed("<p class=\"warning countdown\" aria-label=\"Countdown from five to zero\"><span>5</span><span>4</span><span>3</span><span>2</span><span>1</span><span>0</span></p><p class=\"confetti\">✦ · ✧ · ✦ · ✧ · ✦</p><p>SELF DESTRUCT ABORTED<br>YOU SURVIVED!</p>"),
  satellite: () => fixed("<p>SEARCHING FOR SATELLITES...<br>GPS SIGNAL ACQUIRED<br>LOCATION: GREENLAND<br>WRONG COUNTRY, HACKER!</p><p class=\"flag\">🇬🇱</p>"),
  geomiki: (developer) => fixed(`<p>SECRET DEVELOPER PROFILE<br>NAME: ${escapeHtml(developer)}<br>OCCUPATION: CHEF<br>MISSION: FIND ALL GEOCACHES<br>HAPPY CACHING!</p>`)
});

export const EASTER_COMMANDS = Object.freeze(Object.keys(EASTER_EGGS));
