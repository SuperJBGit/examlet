let viewer;
let pickerObserver;
let countFlashcards = false;
try { countFlashcards = localStorage.getItem("examlet-count-flashcards") === "true"; } catch {}

function mountFlashcards(set) {
 const panel = $("#set-flashcards");
 if (viewer?.id !== set.id) viewer = {id:set.id, index:0, back:false, ratings:new Map()};
 const state = viewer;
 state.index = Math.min(state.index, set.cards.length - 1);
 panel.innerHTML = '<div class="row flash-header"><h2>Flashcards</h2><label class="credit-switch"><input type="checkbox" id="flash-credit" role="switch" aria-label="Count flashcard ratings toward Learn">Count toward Learn</label></div>'+
  '<button type="button" class="flip-card" id="flip-card"><small id="flash-side"></small><span id="flash-text"></span><span class="flip-hint">Flip card ↻</span></button>'+
  '<div class="flash-controls"><div class="deck-nav" role="group" aria-label="Flashcard navigation"><button id="flash-prev" aria-label="Previous flashcard"><svg aria-hidden="true" viewBox="0 0 20 20"><path d="m12 5-5 5 5 5"/></svg></button><span id="flash-position"></span><button id="flash-next" aria-label="Next flashcard"><svg aria-hidden="true" viewBox="0 0 20 20"><path d="m8 5 5 5-5 5"/></svg></button></div>'+
  '<small id="flash-status" role="status"></small><div id="flash-ratings"><button id="flash-miss">'+resultIcon(false)+' Still learning</button><button id="flash-know">'+resultIcon()+' Got it</button></div></div>';
 const credit = $("#flash-credit");
 credit.checked = countFlashcards;
 credit.onchange = () => {
  countFlashcards = credit.checked;
  try { localStorage.setItem("examlet-count-flashcards", String(countFlashcards)); } catch {}
 };
 function draw() {
  const card = set.cards[state.index];
  for(const option of $("#review-links").children){
   option.setAttribute("aria-pressed",String(Number(option.dataset.index)===state.index));
  }
  $("#flash-position").textContent = (state.index+1)+" / "+set.cards.length;
  $("#flash-side").textContent = state.back ? "Term" : "Definition";
  $("#flash-text").textContent = state.back ? card.term : card.def;
  $("#flash-prev").disabled = state.index === 0;
  $("#flash-next").disabled = state.index === set.cards.length-1;
  $("#flash-ratings").hidden = !state.back;
  $("#flash-status").hidden = state.back;
  $("#flash-miss").disabled = $("#flash-know").disabled = !state.back;
  $("#flash-status").textContent = state.ratings.size+" of "+set.cards.length+" rated"+
   (state.ratings.has(card.term) ? " · "+(state.ratings.get(card.term) ? "Got it" : "Still learning") : "");
 }
 function move(index) {
  state.index = index;
  state.back = false;
  draw();
  $("#flip-card").focus({preventScroll:true});
 }
 const links = $("#review-links");
 const title = $("#review-title");
 const column = $(".study-column");
 const cardPriority = [4,1,0,2,3];
 let candidates;
 function rankCards() {
  candidates = set.cards.map((card,index) => ({card,index})).sort((a,b) =>
   cardPriority.indexOf(masteryTier(a.card)) - cardPriority.indexOf(masteryTier(b.card)) ||
   Number(!!b.card.starred) - Number(!!a.card.starred) ||
   (a.card.reviewedAt || 0) - (b.card.reviewedAt || 0) || a.index - b.index);
 }
 function fitPicker() {
  if (!links.isConnected) return;
  const focusedIndex = links.contains(document.activeElement) ? document.activeElement.dataset.index : null;
  links.replaceChildren();
  title.textContent = "Cards to review";
  const top = links.getBoundingClientRect().top;
  const padding = parseFloat(getComputedStyle(links.parentElement).paddingBottom);
  const room = column.getBoundingClientRect().bottom - top - padding;
  const budget = matchMedia("(max-width:760px)").matches ? 148 : Math.max(96,Math.min(420,room));
  const levels = new Set();
  let skipped = 0;
  for (const {card,index} of candidates) {
   const button = document.createElement("button");
   button.type = "button";
   button.dataset.index = index;
   if(masteryTier(card)===4){
    button.dataset.repeat = "true";
    button.setAttribute("aria-label",card.term+" · Repeat errors");
    button.title = "Repeat errors";
   }
   button.setAttribute("aria-controls","flip-card");
   button.setAttribute("aria-pressed",String(index===state.index));
   button.textContent = card.term;
   links.append(button);
   if (links.childElementCount>1 && links.getBoundingClientRect().height>budget+0.5) {
    button.remove();
    if (++skipped>=12) break;
    continue;
   }
   levels.add(masteryTier(card));
  }
  if (levels.size===1) title.textContent = ["Unseen cards","Needs practice","Continue learning","Review mastered cards","Repeat errors"][[...levels][0]];
  if (focusedIndex!=null) (links.querySelector('[data-index="'+focusedIndex+'"]') || links.firstElementChild)?.focus({preventScroll:true});
 }
 links.onclick = event => {
  const button = event.target.closest("button[data-index]");
  if (!button) return;
  move(Number(button.dataset.index));
  $("#flip-card").scrollIntoView({block:"nearest"});
 };
 rankCards();
 fitPicker();
 pickerObserver?.disconnect();
 pickerObserver = new ResizeObserver(fitPicker);
 pickerObserver.observe(column);
 pickerObserver.observe($(".study-sidebar .panel"));
 document.fonts.ready.then(fitPicker);
 function rate(known) {
  const card = set.cards[state.index];
  state.ratings.set(card.term, known);
  if (countFlashcards) {
   recordAttempt(card);
   card.level = known ? Math.max(2,card.level) : 1;
   if(known)recordRecallOutcome(card,true);
   card.flashcardCredit = known;
   save(); scheduleSync();
   $(".study-sidebar .panel").innerHTML = masterySummary(set);
   $("#set-mastery").textContent = setMasteryText(set);
   const badge = document.querySelectorAll(".card-meta small")[state.index];
   badge.textContent = labels[masteryTier(card)];
   badge.dataset.level = masteryTier(card);
   rankCards();
   fitPicker();
  }
  if(state.index < set.cards.length-1) move(state.index+1);
  else {draw(); $("#flip-card").focus({preventScroll:true});}
 }
 $("#flip-card").onclick = () => {state.back = !state.back; draw();};
 $("#flash-prev").onclick = () => move(state.index-1);
 $("#flash-next").onclick = () => move(state.index+1);
 $("#flash-miss").onclick = () => rate(false);
 $("#flash-know").onclick = () => rate(true);
 draw();
}
