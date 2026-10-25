import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// v0.15.4: defensive removeChild patch.
//
// React assumes that the DOM tree it renders is not mutated by third
// parties. Browser extensions (automatic page translators, password
// managers, dark-theme injectors) break this assumption: they replace
// or move text nodes that React owns. When React later unmounts such
// a node it calls removeChild on a parent that no longer owns it, and
// react-dom throws:
//
//   Failed to execute 'removeChild' on 'Node':
//   The node to be removed is not a child of this node.
//
// The primary fix is the <meta name="google" content="notranslate" />
// tag in index.html, which opts the page out of translation. This
// patch is the second line of defense: it detects the exact "node is
// already detached" condition and turns it into a no-op instead of a
// throw, so users running other DOM-mutating extensions never see an
// error boundary trip over an unmount that has nothing to do with
// project logic.
//
// The patch is idempotent: a marker on Node.prototype ensures that a
// hot reload or a second execution never wraps removeChild twice. The
// marker is written onto the prototype itself, not into a module
// variable, because Vite HMR reloads modules but not the DOM.

interface RemoveChildPatchMarker {
  __removeChildPatchedByApp__?: boolean
}

const nodePrototype = Node.prototype as Node & RemoveChildPatchMarker

if (!nodePrototype.__removeChildPatchedByApp__) {
  const originalRemoveChild = Node.prototype.removeChild
  // eslint-disable-next-line no-extend-native
  Node.prototype.removeChild = function <T extends Node>(
    this: Node,
    child: T,
  ): T {
    // child.parentNode is null after the node has been moved or
    // replaced by an extension. child.parentNode === otherNode means
    // the node now belongs to a different parent. Both cases are
    // exactly the ones React cannot recover from on its own, and both
    // are safe to treat as "already removed" for the caller's
    // purposes: the visual outcome is identical because the node is
    // no longer in this parent anyway.
    if (!Object.is(child.parentNode, this)) {
      return child
    }
    return originalRemoveChild.call(this, child) as T
  }
  nodePrototype.__removeChildPatchedByApp__ = true
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)