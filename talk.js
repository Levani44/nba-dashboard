"use strict";
/* 💬 what the agents asked each other (Levan 2027-01-01). Written by agents/board.py: board_questions (question, answer, second looks),
   paper_bets strategy brain_talk (the view after the talk, its own test), learn_reports kinds talk and links_map (agents/links_map.py).
   Shown on #/bets and #/system. The main bets are never changed by a talk. */
const TK_KIND = { team_points: "გუნდის ქულები და მოთამაშეები", team_stat: "გუნდის მაჩვენებელი და მოთამაშე", same_gap: "ერთი მიზეზი, ორი ფსონი", passer: "პასები და ქულები", decided: "ცალმხრივი მატჩი", who_plays: "ვინ თამაშობს" };
const TK_STATE = { open: ["პასუხს ელოდება", "mute"], answered: ["პასუხი არის, მოთამაშის ანალიზი კიდევ ერთხელ გადაიხედება", "mute"], done: ["პასუხი გაცემულია", "good"], closed: ["კითხვა მოიხსნა", "mute"], expired: ["პასუხი ვერ მოვასწარით", "warn"] };
const TK_SIDE = { over: "მეტი", under: "ნაკლები" };
/* pure: one sentence, what a second look changed */
function tkChange(t) {
  const n = (v) => Number(v).toLocaleString("en", { maximumFractionDigits: 1 }), b = t.before || {};
  if (!t.side) return `${t.name}: საუბრის შემდეგ ამ ფსონს აღარ დადებდა (მანამდე: ${TK_SIDE[b.side]} ${n(b.line)}).`;
  if (t.side !== b.side) return `${t.name}: აზრი შეიცვალა, ${TK_SIDE[b.side]} ${n(b.line)}-ის ნაცვლად ახლა ${TK_SIDE[t.side]} ${n(b.line)}.`;
  return Number(t.expected) !== Number(b.expected) ? `${t.name}: მხარე იგივე დარჩა (${TK_SIDE[t.side]} ${n(b.line)}), მოლოდინი კი ${n(b.expected)}-დან ${n(t.expected)}-ზე შეიცვალა.`
    : `${t.name}: აზრი არ შეცვლილა (${TK_SIDE[t.side]} ${n(b.line)}).`;
}
/* pure: the record in words; r = learn_reports talk payload */
function tkRecord(r) {
  const n = (r?.turned?.n || 0) + (r?.withdrawn?.n || 0);
  if (!n) return "საუბარს ჯერ არც ერთი დასრულებული ფსონი არ შეუცვლია, ამიტომ შედეგი ჯერ არ ჩანს.";
  const main = r.turned.main_right + r.withdrawn.main_right;
  return `საუბარმა ${n} დასრულებული ფსონი შეცვალა ან მოხსნა. მათგან თავდაპირველი აზრი ${main}-ჯერ იყო სწორი, ანუ საუბარი ${n - main}-ჯერ დაგვეხმარა.${n < 50 ? " დასკვნისთვის ეს ჯერ ცოტაა." : ""}`;
}
if (typeof module !== "undefined") module.exports = { tkChange, tkRecord };

function talkHtml(t) {
  if (!t || (!t.questions.length && !t.report)) return "";
  const row = (q) => { const s = TK_STATE[q.state] || [q.state, "mute"];
    return `<div class="tk-q"><div><b>${esc(TK_KIND[q.kind] || q.kind)}</b> ${pill(s[0], s[1])} <small class="muted">${esc(gameWhen(q.game_date, { game: q.game_id }))}</small></div><p>❓ ${esc(q.text)}</p>
      ${q.answer?.text ? `<p>💬 ${esc(q.answer.text)}</p>` : ""}${(q.talks || []).map((x) => `<p>🧠 <b>${esc(tkChange(x))}</b> ${esc(x.why || "")}</p>`).join("")}</div>`; };
  const open = t.questions.filter((q) => ["open", "answered"].includes(q.state)).length;
  return `<details class="fold card mt" data-k="bt-talk" ${wOpen.has("bt-talk") ? "open" : ""}><summary><b>💬 რას ეკითხებიან აგენტები ერთმანეთს</b> <small class="muted">ბოლო 3 დღეში ${t.questions.length} კითხვა${open ? `, ${open} პასუხს ელოდება` : ""}</small></summary><div class="fbody">
    <p class="muted">კოდი ადარებს, რას ველით გუნდისგან და რას მისი მოთამაშეებისგან. თუ რამე ერთმანეთს არ ემთხვევა, კითხვას სვამს. მთავარი ფსონი საუბრის გამო არ იცვლება: შეცვლილი აზრი ცალკე სატესტო ფსონია („ტვინი: საუბრის შემდეგ“) და ჯამში არ ითვლება.</p>
    <p>${esc(tkRecord(t.report))}</p>${t.questions.map(row).join("") || `<p class="muted">ბოლო დღეებში წინააღმდეგობა არ აღმოჩნდა.</p>`}</div></details>`;
}
/* system page: is anything calculated and then read by nobody */
const TK_BLOCK = { milestones: "დაბალი ხაზები", my_scorecard: "ტვინის შედეგების ცხრილი", other_tests: "სხვა სატესტო სტრატეგიები", officials: "მსაჯები", espn: "ESPN-ის პროგნოზი", schedule: "დასვენება და მგზავრობა", team_mates_tonight: "თანაგუნდელების დღევანდელი მოლოდინი" };
function linksMapHtml(r, day) {
  if (!r) return `<h2>🔗 კავშირების რუკა</h2><p class="muted">პირველი შემოწმება 15:00-ის გაშვებაზე გაკეთდება.</p>`;
  const q = r.questions || {}, li = (ok, t) => `<li>${ok ? "✅" : "⚠️"} ${t}</li>`;
  return `<h2>🔗 კავშირების რუკა <small class="muted">${esc(String(day).split("-").reverse().slice(0, 2).join("."))}</small></h2><p class="muted">ყოველდღე მოწმდება, ხომ არ ითვლება რამე ტყუილად.</p><ul class="tb-ul">
    ${li(!r.unread.length, r.unread.length ? `ითვლება, მაგრამ არავინ კითხულობს: ${esc(r.unread.map((x) => x.table).join(", "))}.` : `${r.tables} ცხრილიდან ყველას ჰყავს მკითხველი.`)}
    ${li(!r.idle_blocks.length, r.idle_blocks.length ? `ტვინი ხედავს, მაგრამ მის რიცხვს ბოლო ${r.days} დღეში თითქმის არ ცვლის: ${r.idle_blocks.map((x) => `${esc(TK_BLOCK[x.block] || x.block)} (${x.there} ანალიზიდან ${x.moved}-ჯერ)`).join(", ")}.` : "ყველა გათვლა, რომელსაც ტვინი ხედავს, მის რიცხვზე მოქმედებს.")}
    ${li(!q.expired, q.expired ? `უპასუხოდ დარჩა ${q.expired} კითხვა.` : "უპასუხოდ დარჩენილი კითხვა არ არის.")}</ul>`;
}
