import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FLOW_PRESETS,
  INITIAL_MAP_NODES,
  MAP_EDGES,
  computeEdgeGeometry,
  computePortPoint,
  getNodeDimensions,
} from './workflowMapLayout';

test('all workflow map edges reference valid source and target nodes', () => {
  const ids = new Set(INITIAL_MAP_NODES.map((n) => n.id));
  for (const edge of MAP_EDGES) {
    assert.equal(ids.has(edge.source), true, `Missing source node: ${edge.source}`);
    assert.equal(ids.has(edge.target), true, `Missing target node: ${edge.target}`);
  }
});

test('all flow presets reference valid trace sequence node ids', () => {
  const ids = new Set(INITIAL_MAP_NODES.map((n) => n.id));
  for (const preset of FLOW_PRESETS) {
    assert.ok(preset.traceSequence.length >= 4);
    for (const nodeId of preset.traceSequence) {
      assert.equal(ids.has(nodeId), true, `Preset ${preset.id} has unknown node ${nodeId}`);
    }
  }
});

test('merge node distributes 3 distinct input port Y positions and IF node has 2 output port Y positions', () => {
  const mergeNode = INITIAL_MAP_NODES.find((n) => n.id === 'ctrl-autopilot');
  const ifNode = INITIAL_MAP_NODES.find((n) => n.id === 'gate-approvals');
  assert.ok(mergeNode);
  assert.ok(ifNode);

  const p0 = computePortPoint(mergeNode, { x: mergeNode.x, y: mergeNode.y }, 'left', 0);
  const p1 = computePortPoint(mergeNode, { x: mergeNode.x, y: mergeNode.y }, 'left', 1);
  const p2 = computePortPoint(mergeNode, { x: mergeNode.x, y: mergeNode.y }, 'left', 2);
  assert.ok(p0.y < p1.y && p1.y < p2.y);

  const outTrue = computePortPoint(ifNode, { x: ifNode.x, y: ifNode.y }, 'right', 0);
  const outFalse = computePortPoint(ifNode, { x: ifNode.x, y: ifNode.y }, 'right', 1);
  assert.ok(outTrue.y < outFalse.y);
});

test('tools agent bottom diamond ports connect cleanly to circular sub-nodes and loop-back generates valid orthogonal path', () => {
  const nodesById = new Map(INITIAL_MAP_NODES.map((n) => [n.id, n]));
  const positions = Object.fromEntries(INITIAL_MAP_NODES.map((n) => [n.id, { x: n.x, y: n.y }]));

  const modelEdge = MAP_EDGES.find((e) => e.id === 'e-sup-model');
  assert.ok(modelEdge);
  const modelGeom = computeEdgeGeometry(modelEdge, nodesById, positions);
  assert.ok(modelGeom && modelGeom.d.startsWith('M ') && modelGeom.d.includes(' C '));

  const loopEdge = MAP_EDGES.find((e) => e.id === 'e-tap-loopback');
  assert.ok(loopEdge);
  const loopGeom = computeEdgeGeometry(loopEdge, nodesById, positions);
  assert.ok(loopGeom && loopGeom.d.includes(' Q '));

  const agentDim = getNodeDimensions('tools_agent');
  assert.equal(agentDim.width, 236);
});
