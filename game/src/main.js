// Boot and the one loop of Floodlight Cup: input is folded into a command
// every frame, the world advances in fixed 1/60 s steps, the renderer paints
// the state, and match events become sound. Screenshot URLs stage a scene
// instead of running the loop. The cup path runs quarterfinal, semifinal and
// the floodlit final; a friendly is one match with the same rules.

import { STEP, VIEW } from './config.js';
import { keyboardMouseControls, pointInButton } from './input.js';
import { createMatchState } from './match.js';
import { FULLTIME_BUTTONS, MENU_BUTTONS, renderWorld } from './render.js';
import { applyScreenshotScene, sceneFromQuery } from './shots.js';
import { createMatchSound } from './sound.js';
import { EMPTY_COMMAND, startMatch, stepWorld } from './world.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const sound = createMatchSound();

export function bootGame() {
  const shot = sceneFromQuery(window.location.search);
  if (shot) {
    const state = applyScreenshotScene(shot);
    let painted = 0;
    function paint() {
      renderWorld(ctx, state);
      painted += 1;
      if (painted < 2) requestAnimationFrame(paint);
      else window.__shotReady = true;
    }
    requestAnimationFrame(paint);
    window.FloodlightCup = { state, mode: 'shot' };
    return;
  }
  runInteractiveGame();
}

function seedFromQuery() {
  const params = new URLSearchParams(window.location.search);
  const seed = Number.parseInt(params.get('seed') || '', 10);
  return Number.isInteger(seed) ? seed : 20261207;
}

function runInteractiveGame() {
  const input = keyboardMouseControls(canvas);
  let state = createMatchState(seedFromQuery(), { mode: 'cup', cupStage: 0 });
  let accumulator = 0;
  let last = performance.now();
  let pausedFrom = 'play';

  function announce(message) {
    status.textContent = message;
  }

  function newMatch(mode, cupStage) {
    const seed = seedFromQuery() + cupStage * 101 + state.tick;
    const fresh = createMatchState(seed, {
      mode,
      cupStage,
      difficultyIndex: state.difficultyIndex,
      lengthIndex: state.lengthIndex,
      formationIndex: state.teams[0].formationIndex,
    });
    state = fresh;
    startMatch(state);
    announce(`${mode === 'cup' ? 'Cup match' : 'Friendly'} started. Merah attacks right.`);
  }

  function handleMenuClick(click) {
    if (!click) return;
    for (const button of MENU_BUTTONS) {
      if (!pointInButton(click, button)) continue;
      sound.unlock();
      if (button.id === 'cup') newMatch('cup', state.cupStage);
      else if (button.id === 'friendly') newMatch('friendly', 0);
      else if (button.id === 'difficulty') state.difficultyIndex = (state.difficultyIndex + 1) % 3;
      else if (button.id === 'length') {
        state.lengthIndex = (state.lengthIndex + 1) % 3;
        state.duration = [120, 180, 300][state.lengthIndex];
      }
      return;
    }
  }

  function handleFullTimeClick(click) {
    if (!click) return;
    for (const button of FULLTIME_BUTTONS) {
      if (!pointInButton(click, button)) continue;
      sound.unlock();
      if (button.id === 'menu') {
        state = createMatchState(seedFromQuery(), { mode: 'cup', cupStage: 0 });
        announce('Main menu.');
        return;
      }
      const redWon = state.teams[0].score > state.teams[1].score;
      if (state.mode === 'cup' && redWon && state.cupStage < 2) newMatch('cup', state.cupStage + 1);
      else if (state.mode === 'cup' && state.cupWon) newMatch('cup', 0);
      else newMatch(state.mode, state.cupStage);
      return;
    }
  }

  function fixedStepLoop(now) {
    requestAnimationFrame(fixedStepLoop);
    accumulator += Math.min((now - last) / 1000, 0.25);
    last = now;
    const command = input.takeCommand();
    if (state.phase === 'menu') {
      handleMenuClick(input.takeClick());
      if (command.confirm) {
        sound.unlock();
        newMatch('cup', state.cupStage);
      }
      if (input.pressedKey('Digit1')) state.difficultyIndex = 0;
      if (input.pressedKey('Digit2')) state.difficultyIndex = 1;
      if (input.pressedKey('Digit3')) state.difficultyIndex = 2;
    } else if (state.phase === 'fulltime') {
      handleFullTimeClick(input.takeClick());
      if (command.confirm) handleFullTimeClick({ x: FULLTIME_BUTTONS[0].x + 10, y: FULLTIME_BUTTONS[0].y + 10 });
    } else {
      input.takeClick();
      if (command.pause) {
        if (state.phase === 'pause') state.phase = pausedFrom;
        else {
          pausedFrom = state.phase;
          state.phase = 'pause';
        }
      }
      if (command.restart) newMatch(state.mode, state.cupStage);
      if (state.phase !== 'pause') {
        while (accumulator >= STEP) {
          stepWorld(state, command);
          accumulator -= STEP;
        }
      } else {
        accumulator = 0;
      }
    }
    for (const event of state.events) sound.play(event);
    state.events = [];
    renderWorld(ctx, state);
    window.FloodlightCup = {
      state,
      get mode() {
        return state.phase;
      },
      step(ticks, overrides) {
        for (let i = 0; i < ticks; i += 1) {
          stepWorld(state, { ...EMPTY_COMMAND, autopilot: true, ...(overrides || {}) });
        }
        renderWorld(ctx, state);
      },
      startCupMatch() {
        newMatch('cup', state.cupStage);
      },
    };
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.phase === 'play') {
      pausedFrom = 'play';
      state.phase = 'pause';
    }
  });
  canvas.addEventListener('mousedown', () => sound.unlock(), { once: true });
  announce('Floodlight Cup. Press Enter or click Play Cup Match to start.');
  requestAnimationFrame(fixedStepLoop);
}

export function updateGame(state, command) {
  stepWorld(state, command);
}

export function startCupMatch(state) {
  startMatch(state);
}

bootGame();
