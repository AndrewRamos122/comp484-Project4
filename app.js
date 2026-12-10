const CSUN_CENTER = { lat: 34.2396, lng: -118.5281 };
const REQUIRED_ROUNDS = 5;

// These are the five target locations. Adjust a center or radius if you want
// the accepted area to match a more precise point on the campus map.
const rounds = [
  {
    name: "Where is the CSUN Bookstore?",
    center: { lat: 34.237378, lng: -118.528171 },
    radiusMeters: 60,
  },
  {
    name: "Where is Valera Hall?",
    center: { lat: 34.23975, lng: -118.53213 },
    radiusMeters: 60,
  },
  {
    name: "Where is Jacaranda Hall?",
    center: { lat: 34.2411, lng: -118.5285 },
    radiusMeters: 60,
  },
  {
    name: "Where is the Armer Screening Room?",
    // The room is inside Manzanita Hall. This is the building's approximate
    // center; adjust the point if you want the circle centered on the room.
    center: { lat: 34.23735, lng: -118.53007 },
    radiusMeters: 60,
  },
  {
    name: "Where is Arbor Grill?",
    center: { lat: 34.24118, lng: -118.52966 },
    radiusMeters: 60,
  },
];

let map;
let currentRoundIndex = -1;
let correctAnswers = 0;
let answeredCount = 0;
let gameState = "ready";
const answerCircles = [];

const startButton = document.querySelector("#start-button");
const questionTitle = document.querySelector("#question-title");
const feedback = document.querySelector("#feedback");
const roundCounter = document.querySelector("#round-counter");
const scoreNumber = document.querySelector("#score-number");
const answeredNumber = document.querySelector("#answered-number");
const mapStatus = document.querySelector("#map-status");

/** Called by the Google Maps script after it has loaded. */
function initMap() {
  const mapElement = document.querySelector("#map");
  const loadingMessage = mapElement.querySelector(".map-loading");
  if (loadingMessage) loadingMessage.remove();

  map = new google.maps.Map(mapElement, {
    center: CSUN_CENTER,
    zoom: 16,
    mapTypeId: "roadmap",
    disableDefaultUI: true,
    gestureHandling: "none",
    keyboardShortcuts: false,
    zoomControl: false,
    disableDoubleClickZoom: true,
  });

  // The assignment asks for a double-click answer. The event's latLng is the
  // latitude and longitude under the user's pointer.
  map.addListener("dblclick", handleMapDoubleClick);
  mapStatus.textContent = "Map ready";
}

// Google calls this function by name from the script URL in index.html.
window.initMap = initMap;

function handleMapDoubleClick(event) {
  if (!event.latLng) return;

  const guess = event.latLng.toJSON();
  const guessText = `${guess.lat.toFixed(5)}, ${guess.lng.toFixed(5)}`;
  mapStatus.textContent = `Selected coordinates: ${guessText}`;

  if (gameState === "ready") {
    setFeedback(
      `Coordinates: ${guessText}. To record a target, copy these numbers into its center in app.js.`,
      "",
    );
    return;
  }

  if (gameState === "answered") {
    setFeedback(
      "Your answer is recorded. Select Next location to continue.",
      "",
    );
    return;
  }

  if (gameState === "finished") {
    setFeedback(
      "The quiz is finished. Select Play again to start a new round.",
      "",
    );
    return;
  }

  if (gameState !== "playing") return;

  const currentRound = rounds[currentRoundIndex];
  const target = new google.maps.LatLng(
    currentRound.center.lat,
    currentRound.center.lng,
  );
  const guessLocation = new google.maps.LatLng(guess.lat, guess.lng);
  const distanceMeters = getDistanceMeters(guessLocation, target);
  const isCorrect = distanceMeters <= currentRound.radiusMeters;

  answeredCount += 1;
  if (isCorrect) correctAnswers += 1;

  drawAnswerArea(currentRound, isCorrect);
  updateScoreDisplay();

  if (isCorrect) {
    setFeedback(
      "Correct! The green circle marks the location area.",
      "is-correct",
    );
  } else {
    const targetName = currentRound.name
      .replace(/^Where is /, "")
      .replace(/\?$/, "");
    setFeedback(
      `Incorrect. The red circle marks the correct area for ${targetName}.`,
      "is-incorrect",
    );
  }

  if (answeredCount === REQUIRED_ROUNDS) {
    finishQuiz(isCorrect);
  } else {
    gameState = "answered";
    startButton.textContent = "Next location";
  }
}

startButton.addEventListener("click", handleStartButtonClick);

function handleStartButtonClick() {
  if (gameState === "answered") {
    showNextRound();
  } else if (gameState === "ready" || gameState === "finished") {
    startQuiz();
  } else {
    setFeedback("Double-click the map to submit your answer.", "");
  }
}

function startQuiz() {
  const problem = getLocationSetupProblem();
  if (problem) {
    setFeedback(problem, "is-incorrect");
    return;
  }

  clearAnswerCircles();
  currentRoundIndex = 0;
  correctAnswers = 0;
  answeredCount = 0;
  gameState = "playing";

  startButton.textContent = "Submit a map answer";
  showCurrentQuestion();
  updateScoreDisplay();
  setFeedback("Double-click the map to place your answer.", "");
}

function getLocationSetupProblem() {
  if (rounds.length !== REQUIRED_ROUNDS) {
    return `The quiz needs exactly ${REQUIRED_ROUNDS} location objects. It currently has ${rounds.length}.`;
  }

  const missingLocation = rounds.find((round) => !isValidRound(round));
  if (missingLocation) {
    return `Add a valid center coordinate and radius for ${missingLocation.name || "each location"} in app.js.`;
  }

  return "";
}

function isValidRound(round) {
  return Boolean(
    round &&
    typeof round.name === "string" &&
    round.name.trim() &&
    round.center &&
    Number.isFinite(round.center.lat) &&
    round.center.lat >= -90 &&
    round.center.lat <= 90 &&
    Number.isFinite(round.center.lng) &&
    round.center.lng >= -180 &&
    round.center.lng <= 180 &&
    Number.isFinite(round.radiusMeters) &&
    round.radiusMeters > 0,
  );
}

function showCurrentQuestion() {
  const currentRound = rounds[currentRoundIndex];
  questionTitle.textContent = currentRound.name;
  roundCounter.textContent = `${currentRoundIndex + 1} / ${REQUIRED_ROUNDS}`;
}

function showNextRound() {
  currentRoundIndex += 1;
  gameState = "playing";
  startButton.textContent = "Submit a map answer";
  showCurrentQuestion();
  setFeedback("Double-click the map to place your answer.", "");
}

function finishQuiz(lastAnswerWasCorrect) {
  gameState = "finished";
  questionTitle.textContent = "Quiz complete";
  roundCounter.textContent = `${REQUIRED_ROUNDS} / ${REQUIRED_ROUNDS}`;
  startButton.textContent = "Play again";
  const lastAnswerMessage = lastAnswerWasCorrect
    ? "Your last answer was correct."
    : "Your last answer was incorrect; the red circle marks the target area.";
  setFeedback(
    `${lastAnswerMessage} Final score: ${correctAnswers} out of ${REQUIRED_ROUNDS}.`,
    lastAnswerWasCorrect ? "is-correct" : "is-incorrect",
  );
}

function getDistanceMeters(firstPoint, secondPoint) {
  const earthRadiusMeters = 6371000;
  const toRadians = (degrees) => (degrees * Math.PI) / 180;
  const latitudeDifference = toRadians(secondPoint.lat() - firstPoint.lat());
  const longitudeDifference = toRadians(secondPoint.lng() - firstPoint.lng());
  const firstLatitude = toRadians(firstPoint.lat());
  const secondLatitude = toRadians(secondPoint.lat());

  const haversine =
    Math.sin(latitudeDifference / 2) ** 2 +
    Math.cos(firstLatitude) *
      Math.cos(secondLatitude) *
      Math.sin(longitudeDifference / 2) ** 2;

  return 2 * earthRadiusMeters * Math.asin(Math.sqrt(haversine));
}

function drawAnswerArea(round, isCorrect) {
  const color = isCorrect ? "#20825c" : "#c7474d";
  const circle = new google.maps.Circle({
    map,
    center: round.center,
    radius: round.radiusMeters,
    strokeColor: color,
    strokeOpacity: 0.95,
    strokeWeight: 2,
    fillColor: color,
    fillOpacity: 0.3,
    clickable: false,
  });

  // Keep prior answers visible through the final score. A new game clears them.
  answerCircles.push(circle);
}

function clearAnswerCircles() {
  answerCircles.forEach((circle) => circle.setMap(null));
  answerCircles.length = 0;
}

function setFeedback(message, resultClass) {
  feedback.textContent = message;
  feedback.classList.remove("is-correct", "is-incorrect");
  if (resultClass) feedback.classList.add(resultClass);
}

function updateScoreDisplay() {
  scoreNumber.textContent = String(correctAnswers);
  answeredNumber.textContent = String(answeredCount);
  const roundToShow = Math.max(
    0,
    Math.min(currentRoundIndex + 1, REQUIRED_ROUNDS),
  );
  roundCounter.textContent = `${roundToShow} / ${REQUIRED_ROUNDS}`;
}

// Show the initial score before the first round begins.
updateScoreDisplay();

