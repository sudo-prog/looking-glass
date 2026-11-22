/**
 * LOOKING GLASS — Scene element state machine
 *
 * Pure, framework-free state machine for interactive SVG elements in the
 * Scenes workspace. Each element can move between idle / hover / tap / visible
 * in response to pointer and scroll events. The UI owns one machine per element
 * and reads `stateMachineToSvgAttrs` to reflect the current state on the SVG
 * preview. No React, no DOM, no side effects.
 */

export const STATE_MACHINE_STATES = ['idle', 'hover', 'tap', 'visible'];

/** Event name → next state. Unknown events intentionally leave state unchanged. */
const EVENT_STATE_MAP = {
  pointerenter: 'hover',
  pointerover: 'hover',
  pointerleave: 'idle',
  pointerout: 'idle',
  pointerdown: 'tap',
  tap: 'tap',
  scrollIntoView: 'visible',
  visible: 'visible',
  scrollout: 'idle',
  hidden: 'idle',
};

/** SVG presentation attributes for each state. Deterministic and side-effect free. */
const STATE_SVG_ATTRS = {
  idle: { opacity: 1 },
  hover: { opacity: 1 },
  tap: { opacity: 0.8 },
  visible: { opacity: 1 },
};

/**
 * Create a single state machine.
 *
 * @param {string[]} [states] Allowed states (defaults to STATE_MACHINE_STATES).
 * @returns {{ state: string, setState: (next: string) => string,
 *   transition: (event: string) => string, reset: () => string }}
 */
export function createStateMachine(states = STATE_MACHINE_STATES) {
  const allowed = Array.isArray(states) && states.length > 0 ? [...states] : [...STATE_MACHINE_STATES];
  const initial = allowed.includes('idle') ? 'idle' : allowed[0];

  const machine = {
    state: initial,
    setState(next) {
      if (allowed.includes(next)) machine.state = next;
      return machine.state;
    },
    transition(event) {
      const next = EVENT_STATE_MAP[event];
      if (next && allowed.includes(next)) machine.state = next;
      return machine.state;
    },
    reset() {
      machine.state = initial;
      return machine.state;
    },
  };

  return machine;
}

/**
 * Map a machine's current state to SVG presentation attributes.
 *
 * @param {{ state: string }} machine
 * @returns {object} A fresh attribute object (safe to merge into a style prop).
 */
export function stateMachineToSvgAttrs(machine) {
  const state = machine && typeof machine.state === 'string' ? machine.state : 'idle';
  const attrs = STATE_SVG_ATTRS[state] || STATE_SVG_ATTRS.idle;
  return { ...attrs };
}

/**
 * Create a collection of per-element machines keyed by element id.
 *
 * @param {string[]} [states] Allowed states for each machine.
 * @returns {object} Element machine registry.
 */
export function createSceneElementStateMachine(states = STATE_MACHINE_STATES) {
  const machines = Object.create(null);

  function ensure(elementId) {
    if (!elementId || typeof elementId !== 'string') return null;
    if (!machines[elementId]) machines[elementId] = createStateMachine(states);
    return machines[elementId];
  }

  return {
    get(elementId) {
      return ensure(elementId);
    },
    getState(elementId) {
      const machine = ensure(elementId);
      return machine ? machine.state : null;
    },
    transitionElement(elementId, event) {
      const machine = ensure(elementId);
      return machine ? machine.transition(event) : null;
    },
    resetElement(elementId) {
      const machine = ensure(elementId);
      return machine ? machine.reset() : null;
    },
    resetAll() {
      Object.keys(machines).forEach((id) => machines[id].reset());
    },
  };
}
