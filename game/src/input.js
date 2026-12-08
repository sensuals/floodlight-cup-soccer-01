// Keyboard and mouse controls for Floodlight Cup. Raw events are folded into
// one command per tick: movement keys and the mouse aim steer the controlled
// player, a tap passes, a held button charges the rising shot, a held
// through-ball key shows the arc into space, and menu buttons are plain
// rectangles the click handler tests.

import { VIEW } from './config.js';

export function keyboardMouseControls(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const state = {
    mouseX: VIEW.width / 2,
    mouseY: VIEW.height / 2,
    mouseDown: false,
    mouseDownAt: 0,
    rightDown: false,
    click: null,
    chargeFromMouse: false,
  };

  function toGameCoords(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW.width,
      y: ((event.clientY - rect.top) / rect.height) * VIEW.height,
    };
  }

  window.addEventListener('keydown', (event) => {
    const code = event.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(code)) event.preventDefault();
    if (!keys.has(code)) pressed.add(code);
    keys.add(code);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  canvas.addEventListener('mousemove', (event) => {
    const point = toGameCoords(event);
    state.mouseX = point.x;
    state.mouseY = point.y;
  });
  canvas.addEventListener('mousedown', (event) => {
    const point = toGameCoords(event);
    state.mouseX = point.x;
    state.mouseY = point.y;
    if (event.button === 0) {
      state.mouseDown = true;
      state.mouseDownAt = performance.now();
      state.click = point;
    }
    if (event.button === 2) state.rightDown = true;
  });
  window.addEventListener('mouseup', (event) => {
    if (event.button === 0) state.mouseDown = false;
    if (event.button === 2) state.rightDown = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  let wasShootHeld = false;
  let wasThroughHeld = false;

  return {
    takeCommand() {
      let mx = 0;
      let my = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) my -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) my += 1;
      const shootHeld = keys.has('KeyK') || (state.mouseDown && performance.now() - state.mouseDownAt > 160);
      const throughHeld = keys.has('KeyU') || state.rightDown;
      const command = {
        mx,
        my,
        sprint: keys.has('ShiftLeft') || keys.has('ShiftRight'),
        pass: pressed.has('KeyJ') || pressed.has('Space') || (state.click !== null && !shootHeld && performance.now() - state.mouseDownAt < 160 && !state.mouseDown),
        throughHeld,
        throughReleased: wasThroughHeld && !throughHeld,
        shootHeld,
        shootReleased: wasShootHeld && !shootHeld,
        tackle: pressed.has('KeyL') || pressed.has('KeyX'),
        slideHeld: keys.has('KeyL') || keys.has('KeyX'),
        switchPlayer: pressed.has('KeyQ') || pressed.has('Tab'),
        tactical: pressed.has('KeyT'),
        pause: pressed.has('KeyP') || pressed.has('Escape'),
        confirm: pressed.has('Enter') || pressed.has('Space'),
        restart: pressed.has('KeyR'),
        aimX: state.mouseX,
        aimY: state.mouseY,
        hasAim: true,
        autopilot: false,
      };
      wasShootHeld = shootHeld;
      wasThroughHeld = throughHeld;
      pressed.clear();
      return command;
    },
    takeClick() {
      const click = state.click;
      state.click = null;
      return click;
    },
    pressedKey(code) {
      return pressed.has(code);
    },
    clearPressed() {
      pressed.clear();
    },
    mouse: state,
  };
}

export function chargedShot(charge) {
  return {
    power: 470 + charge * 4.6,
    lift: charge > 55 ? (charge - 55) * 3.4 : 0,
    overcharged: charge > 78,
  };
}

export function switchControlledPlayer(currentId, candidates) {
  const next = candidates.find((player) => player.id !== currentId);
  return next ? next.id : currentId;
}

export function tacticalFormationSwitch(currentIndex) {
  return (currentIndex + 1) % 3;
}

export function pointInButton(point, button) {
  return point && point.x >= button.x && point.x <= button.x + button.w && point.y >= button.y && point.y <= button.y + button.h;
}
