'use strict';
const muscles=[
 ['Deltoidi','Danno alla spalla la sua forma arrotondata.','Intorno all’articolazione della spalla.','Sollevano il braccio di lato. Parti diverse del deltoide aiutano anche a portarlo avanti e indietro.','Alza lentamente un braccio di lato fino all’altezza della spalla.'],
 ['Bicipiti','Il bicipite brachiale è uno dei muscoli che piegano il gomito.','Nella parte anteriore del braccio.','Piega il gomito e aiuta a girare il palmo verso l’alto.','Con il palmo verso l’alto, avvicina la mano alla spalla.','Flessore',2],
 ['Tricipiti','Il tricipite brachiale raddrizza il gomito.','Nella parte posteriore del braccio.','Estende l’avambraccio nell’articolazione del gomito.','Parti con il gomito piegato e distendilo lentamente lungo il fianco.','Estensore',1,true],
 ['Pettorali','Il grande pettorale è il muscolo superficiale più ampio del petto.','Sul davanti del torace.','Aiuta a portare il braccio davanti al torace e verso il centro del corpo.','Apri le braccia e avvicinale davanti al petto come per abbracciare un pallone.'],
 ['Addominali','Qui osserviamo soprattutto il retto dell’addome.','Al centro della parte anteriore dell’addome.','Aiuta a flettere il busto e a stabilizzare il bacino.','In piedi, avvicina leggermente il petto al bacino, poi torna diritto.'],
 ['Obliqui','Gli obliqui fanno parte dei muscoli dell’addome.','Ai lati dell’addome.','Aiutano a ruotare e inclinare il busto e a mantenerlo stabile.','Con i piedi fermi, gira lentamente le spalle a destra e a sinistra.'],
 ['Trapezio','È un ampio muscolo che collega collo, spalle e dorso.','Nella parte alta della schiena, dalla nuca alle scapole.','Muove e stabilizza le scapole. Le fibre superiori aiutano a sollevare le spalle.','Solleva le spalle verso le orecchie, poi rilassale.','',null,true],
 ['Dorsali','Qui osserviamo soprattutto i grandi dorsali.','Ai lati della schiena, sotto le scapole.','Aiutano a portare le braccia verso i fianchi e all’indietro.','Porta le mani in alto e poi tira i gomiti verso i fianchi, come se tirassi una corda.','',null,true],
 ['Glutei','Qui osserviamo soprattutto i grandi glutei.','Nella parte posteriore del bacino.','Estendono l’anca e aiutano a rialzarsi da una sedia.','Siediti su una sedia stabile e rialzati lentamente.','',null,true],
 ['Quadricipiti','Ogni quadricipite è formato da quattro parti.','Sul davanti della coscia.','Raddrizza il ginocchio.','Seduto su una sedia, distendi lentamente una gamba davanti a te.','Estensore',10],
 ['Bicipite femorale','Fa parte dei muscoli posteriori della coscia.','Sul retro della coscia, soprattutto verso il lato esterno.','Piega il ginocchio. Il capo lungo aiuta anche a estendere l’anca.','Con una mano appoggiata al muro, piega un ginocchio e porta il tallone indietro.','Flessore',9,true],
 ['Polpacci','Qui osserviamo soprattutto il gastrocnemio, che forma la parte più evidente del polpaccio.','Sul retro della gamba, sotto il ginocchio.','Aiuta a sollevare il tallone e a spingere il piede verso il basso.','Con un appoggio stabile, sollevati sulle punte e poi riabbassa i talloni.','',null,true],
];
const $=id=>document.getElementById(id);
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let selected=-1, quiz=null, viewed=-1, flashing=-1, flashUntil=0, automatic=!reduced, ready=false;
const buttons=muscles.map((m,i)=>{
 const b=document.createElement('button');b.textContent=m[0];b.setAttribute('aria-pressed','false');
 b.onclick=()=>choose(i);$('chips').append(b);return b;
});
const view={yaw:0,pitch:0,zoom:1,goal:0}, detail={yaw:0,pitch:0,zoom:1,goal:null};
const spoken=['','Il flessore piega un’articolazione, diminuendo l’angolo tra le parti che essa unisce.','L’estensore distende un’articolazione, aumentando l’angolo tra le parti che essa unisce.'];
function stopSpeech(){window.speechSynthesis?.cancel();$('listen').textContent='Ascolta';$('audioStatus').textContent='';}
function choose(i){
 stopSpeech();selected=i;viewed=i;flashUntil=0;detail.yaw=0;detail.pitch=0;detail.zoom=1;
 const m=muscles[i];setView(m[7]?Math.PI:0);
 $('name').textContent=m[0];$('intro').textContent=m[1];$('where').textContent=m[2];$('what').textContent=m[3];$('try').textContent=m[4];
 $('tag').hidden=!m[5];$('tag').textContent=m[5]||'';
 $('definition').hidden=!m[5];$('definition').textContent=m[5]?spoken[m[5]==='Flessore'?1:2]:'';
 $('pair').hidden=m[6]==null;if(m[6]!=null){$('pair').textContent='In coppia con '+muscles[m[6]][0].toLowerCase();$('pair').onclick=()=>choose(m[6]);}
 $('sheet').hidden=false;$('miniBox').hidden=false;$('guide').hidden=true;$('solo').disabled=false;
 buttons.forEach((b,k)=>b.setAttribute('aria-pressed',String(i===k)));
}
function setView(yaw){view.goal=yaw;view.pitch=0;if(reduced)view.yaw=yaw;syncViews(yaw);}
function syncViews(yaw){document.querySelectorAll('[data-angle]').forEach(b=>b.setAttribute('aria-pressed',String(Math.abs(Math.atan2(Math.sin(yaw-Number(b.dataset.angle)),Math.cos(yaw-Number(b.dataset.angle))))<.04)));}
document.querySelectorAll('[data-angle]').forEach(b=>b.onclick=()=>setView(+b.dataset.angle));
$('caps').onchange=e=>document.body.classList.toggle('upper',e.target.checked);
$('in').onclick=()=>zoom(view,1.2);$('out').onclick=()=>zoom(view,1/1.2);
$('spin').setAttribute('aria-pressed',String(automatic));
$('spin').onclick=()=>{automatic=!automatic;$('spin').setAttribute('aria-pressed',String(automatic));};
$('listen').onclick=()=>{
 if(!window.speechSynthesis||!window.SpeechSynthesisUtterance){$('audioStatus').textContent='Lettura vocale non disponibile in questo browser.';return;}
 if(speechSynthesis.speaking){stopSpeech();return;}
 const m=muscles[selected];const u=new SpeechSynthesisUtterance([m[0],m[1],'Dove si trova. '+m[2],'A che cosa serve. '+m[3],'Prova tu. '+m[4],$('definition').hidden?'':$('definition').textContent].join(' '));
 u.lang='it-IT';u.rate=.88;const voice=speechSynthesis.getVoices().find(v=>v.lang.toLowerCase().startsWith('it'));if(voice)u.voice=voice;
 $('listen').textContent='Interrompi';u.onend=()=>{$('listen').textContent='Ascolta';};
 u.onerror=e=>{$('listen').textContent='Ascolta';if(!['canceled','interrupted'].includes(e.error))$('audioStatus').textContent='Lettura vocale non disponibile in questo browser.';};
 speechSynthesis.speak(u);
};
function shuffled(){const ids=muscles.map((_,i)=>i);for(let i=ids.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[ids[i],ids[j]]=[ids[j],ids[i]];}return ids.slice(0,6);}
function newGame(){
 if(!ready)return;
 stopSpeech();quiz={ids:shuffled(),index:0,solved:false,hint:false,independent:0};
 viewed=-1;$('quiz').hidden=false;$('details').hidden=true;$('list').hidden=true;$('quizGuide').hidden=false;
 $('solo').checked=false;$('solo').disabled=true;$('game').hidden=true;setView(0);question();
}
function question(){
 quiz.solved=false;quiz.hint=false;viewed=-1;flashUntil=0;
 $('round').textContent='Domanda '+(quiz.index+1)+' di 6';
 $('question').textContent='Tocca sul corpo: '+muscles[quiz.ids[quiz.index]][0]+'.';
 $('feedback').textContent='';$('next').hidden=true;$('hint').hidden=false;
}
function gameAnswer(i){
 if(quiz.solved||quiz.index>=6)return;
 if(i!==quiz.ids[quiz.index]){$('feedback').textContent='Riprova. Puoi ruotare il corpo o chiedere un aiuto.';return;}
 quiz.solved=true;viewed=i;flashUntil=0;if(!quiz.hint)quiz.independent++;
 $('feedback').textContent='Esatto! Dove si trova e quale movimento permette?';$('next').textContent=quiz.index===5?'Vedi risultato':'Prossimo';$('next').hidden=false;$('hint').hidden=true;
}
$('game').onclick=newGame;$('game').disabled=true;
$('hint').onclick=()=>{quiz.hint=true;flashing=quiz.ids[quiz.index];flashUntil=performance.now()+3600;setView(muscles[flashing][7]?Math.PI:0);$('feedback').textContent='Guarda la zona evidenziata sul corpo.';};
$('next').onclick=()=>{
 if(quiz.index===6){newGame();return;}
 quiz.index++;
 if(quiz.index<6){question();return;}
 viewed=-1;$('round').textContent='Gioco completato';$('question').textContent='Hai trovato tutti e 6 i gruppi muscolari.';$('feedback').textContent='Trovati senza aiuto: '+quiz.independent+' su 6.';$('next').textContent='Gioca ancora';
};
$('exit').onclick=()=>{quiz=null;flashUntil=0;$('quiz').hidden=true;$('details').hidden=false;$('list').hidden=false;$('quizGuide').hidden=true;$('game').hidden=false;if(selected>=0)choose(selected);else viewed=-1;};
