"use strict";
/* 🏦 "where can I place it": our pick at bet365 and Cloudbet (Levan 2027-01-01: he could not find our picks on the sites).
   bet365 = player_prop_lines (every evening at 21:00), Cloudbet = site_lines (agents/site_lines.py, every other night, with a link).
   Information only: it changes no pick and no total. */
const SITE_ORDER = ["bet365", "Cloudbet"];
/* pure: how the site's line compares with ours, for OUR side. Over wants a lower line, under a higher one */
function siteDiff(side, ours, theirs) {
  if (ours == null || theirs == null || Number(ours) === Number(theirs)) return "";
  return (side === "over") === (Number(theirs) < Number(ours)) ? "better" : "worse";
}
/* pure: what each site has for one pick. info = { quotes: [{ book, line, over, under, at, url }], games: [books that have this game] } */
function sitePick(info, side, line) {
  if (!info || !["over", "under"].includes(side)) return [];
  return SITE_ORDER.map((book) => {
    const q = (info.quotes || []).find((x) => x.book === book);
    if (!q) return (info.games || []).includes(book) ? { book, none: true } : null;   // nothing was fetched for this game: say nothing
    const odds = Number(side === "over" ? q.over : q.under);
    return odds > 1 ? { book, line: Number(q.line), odds: odds.toFixed(2), at: q.at, diff: siteDiff(side, line, q.line), url: /^https:\/\/www\.cloudbet\.com\//.test(q.url || "") ? q.url : "" } : { book, none: true };
  }).filter(Boolean);
}
if (typeof module !== "undefined") module.exports = { siteDiff, sitePick };

function siteRow(info, side, line) {
  const l = sitePick(info, side, line), word = side === "over" ? "მეტი" : "ნაკლები";
  if (!l.length || (info.tip && Date.now() >= +new Date(info.tip))) return "";
  return `<div class="sites"><small class="muted">🏦 სად იდება:</small>${l.map((x) => x.none ? `<div><b>${x.book}</b> <span class="muted">ამ მოთამაშის ეს ხაზი ვერ ვნახეთ</span></div>`
    : `<div><b>${x.book}</b> ${word} ${num(x.line)} · <b>${x.odds}</b>${x.diff ? ` <span class="${x.diff === "better" ? "up" : "down"}">ხაზი სხვაა, ჩვენთვის ${x.diff === "better" ? "უკეთესი" : "უარესი"}</span>` : ""} <small class="muted">ვნახეთ ${esc(geTip(x.at))}</small>${x.url ? ` <a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" onkeydown="event.stopPropagation()">გახსენი მატჩი ↗</a>` : ""}</div>`).join("")}</div>`;
}
