/* Yardımcı fonksiyonlar */
const $ = i => document.getElementById(i), rnd = Math.random, esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
