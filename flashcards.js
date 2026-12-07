let viewer;
let countFlashcards = false;
try { countFlashcards = localStorage.getItem("examlet-count-flashcards") === "true"; } catch {}

function mountFlashcards(set) {
 const panel = $("#set-flashcards");
 if (viewer?.id !== set.id) viewer = {id:set.id, index:0, back:false, ratings:new Map()};
 const state = viewer;
 state.index = Math.min(state.index, set.cards.length - 1);
 panel.innerHTML = '<div class="row"><h2>Flashcards</h2><span id="flash-position"></span></div>'+
  '<button type="button" class="flip-card" id="flip-card"><small id="flash-side"></small><span id="flash-text"></span><span class="flip-hint">Flip card ↻</span></button>'+
  '<div class="flash-controls"><div><button id="flash-prev" aria-label="Previous flashcard">←</button><button id="flash-next" aria-label="Next flashcard">→</button></div>'+
  '<div id="flash-ratings"><button id="flash-miss">'+resultIcon(false)+' Still learning</button><button id="flash-know">'+resultIcon()+' Got it</button></div></div>'+
  '<div class="deck-footer"><small id="flash-status" role="status"></small><label class="flash-setting"><input type="checkbox" id="flash-credit"> Count ratings toward Learn</label></div>';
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
 function showReviewLinks() {
  const level = [1,0,2,3].find(level => set.cards.some(card => card.level === level));
  $("#review-title").textContent = ["Unseen cards","Needs practice","Continue learning","Review mastered cards"][level];
  const links = $("#review-links");
  links.replaceChildren();
  for (const [index,card] of set.cards.entries()) {
   if (card.level !== level) continue;
   const button = document.createElement("button");
   button.type = "button";
   button.dataset.index = index;
   button.setAttribute("aria-controls","flip-card");
   button.textContent = card.term;
   button.onclick = () => {
    move(index);
    $("#flip-card").scrollIntoView({block:"nearest"});
   };
   links.append(button);
   if (links.childElementCount === 4) break;
  }
 }
 showReviewLinks();
 function rate(known) {
  const card = set.cards[state.index];
  state.ratings.set(card.term, known);
  if (countFlashcards) {
   recordAttempt(card);
   card.level = known ? Math.max(2,card.level) : 1;
   card.flashcardCredit = known;
   save(); scheduleSync();
   $(".study-sidebar .panel").innerHTML = masterySummary(set);
   $("#set-mastery").textContent = setMasteryText(set);
   const badge = document.querySelectorAll(".card-meta small")[state.index];
   badge.textContent = labels[card.level];
   badge.dataset.level = card.level;
   showReviewLinks();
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
