const ACTIVITIES = {
  safari: {
    title: "Number Safari", eyebrow: "NUMBER SAFARI", gameTitle: "Find the number",
    questions: [
      {prompt:"Find number 1",hint:"One little sun is shining.",answer:1,choices:[3,1,4,2]},
      {prompt:"Find number 2",hint:"Two hands can clap together.",answer:2,choices:[5,2,1,4]},
      {prompt:"Find number 3",hint:"A triangle has three sides.",answer:3,choices:[3,5,2,1]},
      {prompt:"Find number 4",hint:"A chair often has four legs.",answer:4,choices:[2,4,1,5]},
      {prompt:"Find number 5",hint:"Count the fingers on one hand.",answer:5,choices:[4,1,5,3]}
    ]
  },
  builder: {
    title:"Number Builder",eyebrow:"NUMBER BUILDER",gameTitle:"What comes next?",
    questions:[
      {prompt:"What comes after 1?",hint:"Count up: 1, then…",answer:2,choices:[3,2,4,1]},
      {prompt:"What comes after 3?",hint:"Keep counting forward.",answer:4,choices:[2,5,4,1]},
      {prompt:"What comes before 5?",hint:"Count backwards one step.",answer:4,choices:[3,4,2,5]},
      {prompt:"What is 2 + 2?",hint:"Two and two make a group.",answer:4,choices:[5,3,4,2]},
      {prompt:"What is 3 + 2?",hint:"Start at three and count two more.",answer:5,choices:[4,5,2,6]}
    ]
  },
  patterns: {
    title:"Pattern Party",eyebrow:"PATTERN PARTY",gameTitle:"Complete the pattern",
    questions:[
      {prompt:"1, 2, __, 4",hint:"The numbers are counting up by one.",answer:3,choices:[4,3,5,1]},
      {prompt:"2, 4, __, 8",hint:"Each number jumps forward by two.",answer:6,choices:[5,6,7,9]},
      {prompt:"5, 4, __, 2",hint:"The numbers are counting backwards.",answer:3,choices:[1,3,4,5]},
      {prompt:"1, 3, __, 7",hint:"Skip one number each time.",answer:5,choices:[4,5,6,8]},
      {prompt:"2, 3, 4, __",hint:"What number comes after four?",answer:5,choices:[6,3,5,4]}
    ]
  }
};

const STORAGE_KEY = "n-alpha-progress-v2";
const SETTINGS_KEY = "n-alpha-settings-v2";
const defaultProgress = () => ({
  stars:0, completed:0, correct:0, attempts:0, streak:0, lastPlayed:"",
  activities:{safari:0,builder:0,patterns:0}
});
const defaultSettings = {speech:true,hints:true,gestureMode:"precise"};
let progress = loadJSON(STORAGE_KEY, defaultProgress);
let settings = loadJSON(SETTINGS_KEY, () => ({...defaultSettings}));
let activeActivity = null;
let questionIndex = 0;
let selectedValue = null;
let sessionCorrect = 0;
let sessionAttempts = 0;
let sessionStars = 0;
let locked = false;
let cameraStream = null;
let handLandmarker = null;
let cameraFrame = 0;
let pinchActive = false;
let heldTile = null;
let lastVideoTime = -1;
let smoothedCursorX = null;
let smoothedCursorY = null;
let pinchStartFrames = 0;
let pinchReleaseFrames = 0;

const $ = (id) => document.getElementById(id);
const openModal = (id) => { const node=$(id); node.classList.add("is-open"); node.setAttribute("aria-hidden","false"); document.body.style.overflow="hidden"; };
const closeModal = (id) => { const node=$(id); node.classList.remove("is-open"); node.setAttribute("aria-hidden","true"); if(!document.querySelector(".modal-backdrop.is-open")) document.body.style.overflow=""; };
function loadJSON(key,fallbackFactory){
  const makeFallback=()=>typeof fallbackFactory==="function"?fallbackFactory():{...fallbackFactory};
  try{
    const raw=localStorage.getItem(key);
    const defaults=makeFallback();
    if(!raw)return defaults;
    const saved=JSON.parse(raw);
    return {...defaults,...saved,...(defaults.activities?{activities:{...defaults.activities,...(saved.activities||{})}}:{})};
  }catch(error){
    console.warn("Saved browser data could not be read; using defaults.",error);
    return makeFallback();
  }
}
function saveProgress(){try{localStorage.setItem(STORAGE_KEY,JSON.stringify(progress));}catch(error){console.warn("Progress could not be saved:",error);}}
function saveSettings(){try{localStorage.setItem(SETTINGS_KEY,JSON.stringify(settings));}catch(error){console.warn("Settings could not be saved:",error);}}
function todayKey(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");}
function updateStreak(){
  const today=todayKey();
  if(progress.lastPlayed!==today){
    const previous=new Date();previous.setDate(previous.getDate()-1);
    const yesterday=[previous.getFullYear(),String(previous.getMonth()+1).padStart(2,"0"),String(previous.getDate()).padStart(2,"0")].join("-");
    progress.streak=progress.lastPlayed===yesterday?progress.streak+1:1;
    progress.lastPlayed=today;
  }
}
function renderProgress(){
  $("header-streak").textContent=progress.streak||0;
  $("stat-stars").textContent=progress.stars||0;
  $("stat-completed").textContent=progress.completed||0;
  $("stat-accuracy").textContent=progress.attempts?Math.round(progress.correct/progress.attempts*100)+"%":"—";
  for(const key of Object.keys(ACTIVITIES)){
    const done=Math.min(5,progress.activities[key]||0);
    const bar=$("progress-"+key);
    const label=$("progress-"+key+"-label");
    if(bar)bar.style.width=(done/5*100)+"%";
    if(label)label.textContent=done+" / 5";
  }
}
function speak(text){
  if(!settings.speech||!("speechSynthesis" in window))return;
  window.speechSynthesis.cancel();
  const utterance=new SpeechSynthesisUtterance(text);
  utterance.rate=.88;utterance.pitch=1.08;utterance.lang="en-US";
  window.speechSynthesis.speak(utterance);
}
function shuffle(values){const copy=[...values];for(let i=copy.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[copy[i],copy[j]]=[copy[j],copy[i]];}return copy;}
function startActivity(key){
  if(!ACTIVITIES[key])return;
  activeActivity=key;questionIndex=0;sessionCorrect=0;sessionAttempts=0;sessionStars=0;selectedValue=null;locked=false;
  $("game-eyebrow").textContent=ACTIVITIES[key].eyebrow;
  $("game-title").textContent=ACTIVITIES[key].gameTitle;
  openModal("game-modal");renderQuestion();
}
function renderQuestion(){
  if(!activeActivity)return;
  const activity=ACTIVITIES[activeActivity];
  const question=activity.questions[questionIndex];
  selectedValue=null;locked=false;
  $("round-number").textContent=questionIndex+1;
  $("game-progress-fill").style.width=((questionIndex)/activity.questions.length*100)+"%";
  $("question-text").textContent=question.prompt;
  $("question-hint").textContent=settings.hints?question.hint:"Choose the correct number tile.";
  $("drop-label").textContent="Place your answer here";
  $("selected-label").textContent="Pick a number tile below";
  $("drop-zone").classList.remove("has-selection","is-over");
  $("check-answer").disabled=true;
  $("game-feedback").className="game-feedback";
  $("game-feedback").textContent="Choose a tile, then place it in the answer area.";
  $("tile-tray").replaceChildren();
  shuffle(question.choices).forEach((value)=>{
    const tile=document.createElement("button");
    tile.type="button";tile.className="number-tile";tile.textContent=value;
    tile.dataset.value=String(value);tile.setAttribute("aria-label","Number "+value);
    tile.addEventListener("click",()=>selectTile(value,tile));
    tile.addEventListener("pointerdown",(event)=>beginPointerDrag(event,tile));
    $("tile-tray").append(tile);
  });
  if(settings.speech)setTimeout(()=>speak(question.prompt),180);
}
function selectTile(value,tile){
  if(locked)return;
  selectedValue=Number(value);
  document.querySelectorAll(".number-tile").forEach(node=>node.classList.toggle("selected",node===tile));
  $("drop-zone").classList.add("has-selection");
  $("drop-label").textContent="Your answer: "+selectedValue;
  $("selected-label").textContent="Now place your answer";
  $("check-answer").disabled=false;
  $("game-feedback").className="game-feedback";
  $("game-feedback").textContent="Nice choice! Place it in the answer area.";
}
function beginPointerDrag(event,tile){
  if(event.pointerType==="mouse"&&event.button!==0)return;
  if(locked)return;
  tile.setPointerCapture?.(event.pointerId);
  tile.classList.add("is-held");
  const onUp=(upEvent)=>{
    tile.classList.remove("is-held");
    document.removeEventListener("pointerup",onUp,true);
    const target=document.elementFromPoint(upEvent.clientX,upEvent.clientY);
    if(target&&target.closest("#drop-zone")){selectTile(Number(tile.dataset.value),tile);submitAnswer();}
    else selectTile(Number(tile.dataset.value),tile);
  };
  document.addEventListener("pointerup",onUp,true);
}
function submitAnswer(){
  if(locked||selectedValue===null)return;
  const question=ACTIVITIES[activeActivity].questions[questionIndex];
  sessionAttempts++;progress.attempts++;updateStreak();
  if(selectedValue===question.answer){
    locked=true;sessionCorrect++;sessionStars+=1;progress.correct++;progress.stars++;
    $("game-feedback").className="game-feedback good";
    $("game-feedback").textContent=["Brilliant! You got it! ✦","That's right! Great thinking! ✦","Wonderful work! ✦"][Math.floor(Math.random()*3)];
    $("drop-label").textContent="✓ "+selectedValue+" is correct!";
    $("tile-tray").querySelectorAll("button").forEach(button=>button.disabled=true);
    $("check-answer").disabled=true;
    speak("That's right. Well done!");
    setTimeout(nextQuestion,950);
  }else{
    $("game-feedback").className="game-feedback bad";
    $("game-feedback").textContent="Not quite. Try another tile — you've got this!";
    $("drop-zone").classList.remove("has-selection");
    $("drop-label").textContent="Try another answer";
    $("selected-label").textContent="Choose a different number";
    selectedValue=null;$("check-answer").disabled=true;
    document.querySelectorAll(".number-tile").forEach(node=>node.classList.remove("selected"));
    speak("Try again. You can do it!");
  }
  saveProgress();renderProgress();
}
function nextQuestion(){
  if(!activeActivity)return;
  questionIndex++;
  if(questionIndex>=ACTIVITIES[activeActivity].questions.length){finishActivity();return;}
  renderQuestion();
}
function skipQuestion(){
  if(!activeActivity)return;
  questionIndex++;
  if(questionIndex>=ACTIVITIES[activeActivity].questions.length){finishActivity();return;}
  renderQuestion();
}
function finishActivity(){
  const key=activeActivity;
  progress.completed+=sessionCorrect;
  progress.activities[key]=Math.max(progress.activities[key]||0,sessionCorrect);
  progress.activities[key]=Math.max(progress.activities[key],Math.min(5,(progress.activities[key]||0)));
  saveProgress();renderProgress();stopCamera();
  closeModal("game-modal");
  $("result-score").textContent=sessionStars;
  $("result-correct").textContent=sessionCorrect+"/5";
  $("result-title").textContent=sessionCorrect===5?"Perfect adventure!":"Adventure complete!";
  $("result-copy").textContent=sessionCorrect===5?"Five brilliant answers. You're a number superstar!":"You finished the activity. Every try helps your brain grow.";
  openModal("result-modal");
}
function showInfo(){openModal("info-modal");}
function launchGestureMode(){
  startActivity("safari");
  if($("camera-panel").hidden)toggleCameraPanel();
  return startCamera();
}
function toggleCameraPanel(){
  const panel=$("camera-panel");
  panel.hidden=!panel.hidden;
  $("camera-button").textContent=panel.hidden?"◎ Play with hand gestures":"◎ Hide gesture controls";
  if(panel.hidden)stopCamera();
}
function cameraMessage(message){$("camera-status").textContent=message;}
async function startCamera(){
  if(!navigator.mediaDevices?.getUserMedia){
    cameraMessage("Camera access is not available in this browser. Use touch or mouse controls instead.");
    return;
  }
  if(!window.isSecureContext){
    cameraMessage("Camera needs a secure page. Open this game on HTTPS or localhost.");
    return;
  }

  $("start-camera").disabled=true;
  $("start-camera").textContent=cameraStream?"Loading…":"Requesting permission…";
  cameraMessage("Requesting camera permission…");

  // Ask for the camera first. The preview should work even if the optional
  // hand-tracking library or its model cannot be downloaded.
  try{
    if(!cameraStream){
      cameraStream=await navigator.mediaDevices.getUserMedia({
        video:{facingMode:"user",width:{ideal:640},height:{ideal:480}},
        audio:false
      });
    }
    const video=$("camera-video");
    if(video.srcObject!==cameraStream)video.srcObject=cameraStream;
    if($("cursor-mode"))$("cursor-mode").value=settings.gestureMode||"precise";
    await video.play();
    $("camera-placeholder").hidden=true;
    video.style.display="block";
    $("start-camera").hidden=true;
    $("stop-camera").hidden=false;
    cameraMessage("Camera is on. Loading hand tracking…");
  }catch(error){
    console.error("Camera permission/setup failed:",error);
    await stopCamera();
    const message=error.name==="NotAllowedError"
      ?"Camera permission was denied. Allow camera access in your browser's site settings, then try again."
      :error.name==="NotFoundError"
        ?"No camera was found. Connect a webcam or use touch/mouse controls."
        :"Could not open the camera. Check browser permissions and make sure the site uses HTTPS.";
    cameraMessage(message);
    $("start-camera").disabled=false;
    $("start-camera").textContent="Try camera again";
    return;
  }

  try{
    const vision=await import("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs");
    const fileset=await vision.FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm");
    const options={
      baseOptions:{
        modelAssetPath:"https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
        delegate:"GPU"
      },
      runningMode:"VIDEO",
      numHands:1
    };
    try{
      handLandmarker=await vision.HandLandmarker.createFromOptions(fileset,options);
    }catch{
      options.baseOptions.delegate="CPU";
      handLandmarker=await vision.HandLandmarker.createFromOptions(fileset,options);
    }
    $("hand-cursor").style.display="block";
    $("start-camera").hidden=true;
    $("stop-camera").hidden=false;
    cameraMessage("Precision tracking ready. Pinch a tile, move your hand across the game, then release over the answer area.");
    if(cameraFrame)cancelAnimationFrame(cameraFrame);
    detectHand();
  }catch(error){
    console.error("Hand tracking model failed to load:",error);
    if(handLandmarker){try{handLandmarker.close();}catch{}}
    handLandmarker=null;
    $("hand-cursor").style.display="none";
    $("start-camera").hidden=false;
    $("start-camera").disabled=false;
    $("start-camera").textContent="Retry hand tracking";
    $("stop-camera").hidden=false;
    cameraMessage("Your camera is working, but hand tracking could not load. Check your internet connection or CDN access and retry. Touch and mouse controls still work.");
  }
}
function mapHandToGamePoint(index, rect){
  const mirroredX=Math.max(0,Math.min(1,1-index.x));
  const verticalY=Math.max(0,Math.min(1,index.y));
  return {
    x:rect.left+mirroredX*rect.width,
    y:rect.top+verticalY*rect.height
  };
}
function getPinchRatio(landmarks){
  const wrist=landmarks[0],middleMcp=landmarks[9],index=landmarks[8],thumb=landmarks[4];
  if(!wrist||!middleMcp||!index||!thumb)return Infinity;
  const palmScale=Math.hypot(middleMcp.x-wrist.x,middleMcp.y-wrist.y);
  if(palmScale<0.0001)return Infinity;
  const fingertipDistance=Math.hypot(index.x-thumb.x,index.y-thumb.y);
  return fingertipDistance/palmScale;
}
function detectHand(){
  const video=$("camera-video");
  if(!handLandmarker||!cameraStream)return;
  if(video.readyState>=2&&video.currentTime!==lastVideoTime){
    lastVideoTime=video.currentTime;
    try{
      const result=handLandmarker.detectForVideo(video,performance.now());
      const landmarks=result.landmarks?.[0];
      if(landmarks){
        const gameArea=$("game-modal");
        const rect=gameArea.getBoundingClientRect();
        const point=mapHandToGamePoint(landmarks[8],rect);
        const cursor=$("hand-cursor");
        const mode=$("cursor-mode")?.value||settings.gestureMode||"precise";
        const baseSmoothing=mode==="fast"?.48:mode==="balanced"?.32:.20;

        if(smoothedCursorX===null||smoothedCursorY===null){
          smoothedCursorX=point.x;
          smoothedCursorY=point.y;
        }else{
          const movement=Math.hypot(point.x-smoothedCursorX,point.y-smoothedCursorY);
          const alpha=Math.min(.68,baseSmoothing+movement/Math.max(rect.width,rect.height)*1.1);
          smoothedCursorX+=(point.x-smoothedCursorX)*alpha;
          smoothedCursorY+=(point.y-smoothedCursorY)*alpha;
        }
        cursor.style.left=smoothedCursorX+"px";
        cursor.style.top=smoothedCursorY+"px";

        // Palm-relative distance adapts to hand size and camera distance.
        // Separate close/open thresholds prevent rapid pinch flicker.
        const pinchRatio=getPinchRatio(landmarks);
        if(!pinchActive){
          pinchReleaseFrames=0;
          pinchStartFrames=pinchRatio<.30?pinchStartFrames+1:0;
          if(pinchStartFrames>=2){
            pinchActive=true;
            pinchStartFrames=0;
            const hit=document.elementFromPoint(smoothedCursorX,smoothedCursorY);
            const tile=hit?.closest(".number-tile");
            if(tile&&!tile.disabled){
              heldTile=tile;
              heldTile.classList.add("is-held");
              selectTile(Number(tile.dataset.value),tile);
            }
          }
        }else{
          pinchStartFrames=0;
          pinchReleaseFrames=pinchRatio>.49?pinchReleaseFrames+1:0;
          if(pinchReleaseFrames>=2){
            pinchActive=false;
            pinchReleaseFrames=0;
            if(heldTile){
              const hit=document.elementFromPoint(smoothedCursorX,smoothedCursorY);
              if(hit?.closest("#drop-zone"))submitAnswer();
              heldTile.classList.remove("is-held");
              heldTile=null;
            }
          }
        }
        cursor.classList.toggle("pinching",pinchActive);
      }else{
        $("hand-cursor").style.left="-40px";
        if(heldTile){heldTile.classList.remove("is-held");heldTile=null;}
        pinchActive=false;
        pinchStartFrames=0;
        pinchReleaseFrames=0;
        smoothedCursorX=null;
        smoothedCursorY=null;
      }
    }catch(error){console.warn("Hand tracking frame failed:",error);}
  }
  cameraFrame=requestAnimationFrame(detectHand);
}
async function stopCamera(){
  if(cameraFrame)cancelAnimationFrame(cameraFrame);cameraFrame=0;
  if(cameraStream){cameraStream.getTracks().forEach(track=>track.stop());cameraStream=null;}
  if(handLandmarker){try{handLandmarker.close();}catch{}handLandmarker=null;}
  const video=$("camera-video");if(video)video.srcObject=null;
  if($("camera-placeholder"))$("camera-placeholder").hidden=false;
  if($("hand-cursor"))$("hand-cursor").style.display="none";
  if($("start-camera")){$("start-camera").hidden=false;$("start-camera").disabled=false;$("start-camera").textContent="Start camera";}
  if($("stop-camera"))$("stop-camera").hidden=true;
  if($("camera-video"))$("camera-video").style.display="none";
  heldTile?.classList.remove("is-held");heldTile=null;pinchActive=false;pinchStartFrames=0;pinchReleaseFrames=0;smoothedCursorX=null;smoothedCursorY=null;lastVideoTime=-1;
}
function goHome(){
  stopCamera();closeModal("result-modal");closeModal("game-modal");activeActivity=null;
  window.scrollTo({top:0,behavior:"smooth"});
}
function bindEvents(){
  document.querySelectorAll("[data-start]").forEach(button=>button.addEventListener("click",()=>startActivity(button.dataset.start)));
  $("continue-button").addEventListener("click",()=>startActivity("safari"));
  $("gesture-home-button").addEventListener("click",launchGestureMode);
  $("close-game").addEventListener("click",()=>{stopCamera();closeModal("game-modal");});
  $("check-answer").addEventListener("click",submitAnswer);
  $("drop-zone").addEventListener("click",submitAnswer);
  $("drop-zone").addEventListener("keydown",event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();submitAnswer();}});
  $("skip-question").addEventListener("click",skipQuestion);
  $("speak-button").addEventListener("click",()=>speak($("question-text").textContent));
  $("camera-button").addEventListener("click",toggleCameraPanel);
  $("start-camera").addEventListener("click",startCamera);
  $("stop-camera").addEventListener("click",stopCamera);
  $("cursor-mode").addEventListener("change",()=>{settings.gestureMode=$("cursor-mode").value;saveSettings();smoothedCursorX=null;smoothedCursorY=null;});
  $("play-again").addEventListener("click",()=>{closeModal("result-modal");if(activeActivity)startActivity(activeActivity);});
  $("back-home").addEventListener("click",goHome);
  $("how-button").addEventListener("click",showInfo);
  $("gesture-help-button").addEventListener("click",()=>{showInfo();});
  $("close-info").addEventListener("click",()=>closeModal("info-modal"));
  $("got-it").addEventListener("click",()=>closeModal("info-modal"));
  $("settings-button").addEventListener("click",()=>{ $("speech-toggle").checked=settings.speech;$("hints-toggle").checked=settings.hints;openModal("settings-modal");});
  $("close-settings").addEventListener("click",()=>closeModal("settings-modal"));
  $("save-settings").addEventListener("click",()=>{settings={speech:$("speech-toggle").checked,hints:$("hints-toggle").checked};saveSettings();closeModal("settings-modal");});
  document.querySelectorAll("[data-nav]").forEach(link=>link.addEventListener("click",()=>{document.querySelectorAll("[data-nav]").forEach(n=>n.classList.remove("active"));link.classList.add("active");}));
  ["game-modal","result-modal","info-modal","settings-modal"].forEach(id=>$(id).addEventListener("click",event=>{if(event.target.id===id){if(id==="game-modal")stopCamera();closeModal(id);}}));
  document.addEventListener("keydown",event=>{if(event.key==="Escape"){stopCamera();document.querySelectorAll(".modal-backdrop.is-open").forEach(node=>closeModal(node.id));}});
  $("camera-video").style.display="none";
}
bindEvents();renderProgress();
