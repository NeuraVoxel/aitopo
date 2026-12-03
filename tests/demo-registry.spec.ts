import { describe, expect, it } from 'vitest'
import { parseDocument } from '../src/protocol/index.ts'
import { OCC_CELL_COUNT } from '../demo/samples/adas/occupancy-bev.ts'
import { PERF_CELL_COUNT } from '../demo/samples/elements/perf-grid.ts'
import { DEFAULT_SAMPLE_ID, getSample, listSamples } from '../demo/samples/registry.ts'

describe('demo sample registry', () => {
  it('defaults to hello-world with two nodes and one edge', () => {
    const sample = getSample(DEFAULT_SAMPLE_ID)
    expect(sample).toBeDefined()
    const doc = parseDocument(sample!.document)
    expect(doc.nodes).toHaveLength(2)
    expect(doc.edges).toHaveLength(1)
  })

  it('lists elements, adas, agents, dsh, flows in order', () => {
    const samples = listSamples()
    expect(samples[0]?.id).toBe(DEFAULT_SAMPLE_ID)
    expect(samples[0]?.group).toBe('elements')
    const groupIndexes = samples.map(s => s.group)
    const first = (group: string): number => groupIndexes.indexOf(group as never)
    const last = (group: string): number => groupIndexes.lastIndexOf(group as never)
    expect(last('elements')).toBeLessThan(first('adas'))
    expect(last('adas')).toBeLessThan(first('agents'))
    expect(last('agents')).toBeLessThan(first('dsh'))
    expect(last('dsh')).toBeLessThan(first('flows'))
    expect(samples.filter(s => s.group === 'business')).toEqual([])
  })

  it('registers element showcases', () => {
    const ids = new Set(listSamples().map(s => s.id))
    for (const id of [
      'hello-world',
      'node',
      'edge',
      'path',
      'shape-node',
      'layer',
      'group',
      'alarm',
      'subnetwork',
    ]) {
      expect(ids.has(id)).toBe(true)
      const sample = getSample(id)
      expect(sample?.group).toBe('elements')
      const doc = parseDocument(sample!.document)
      const count =
        doc.nodes.length
        + doc.edges.length
        + (doc.groups?.length ?? 0)
        + (doc.paths?.length ?? 0)
        + (doc.shapeNodes?.length ?? 0)
      // Edge is a full style.route catalog; other element demos stay compact.
      expect(count).toBeLessThanOrEqual(id === 'edge' ? 120 : 15)
      expect(doc.nodes.every(n => n.x !== undefined && n.y !== undefined)).toBe(true)
    }

    expect(ids.has('elements-perf-grid')).toBe(true)
    const perf = getSample('elements-perf-grid')!
    expect(perf.group).toBe('elements')
    expect(perf.title).toBe('Perf')
    expect(perf.expandPartialDirty).toBe(false)
    const perfDoc = parseDocument(perf.document)
    expect(perfDoc.nodes).toHaveLength(PERF_CELL_COUNT)
    expect(perfDoc.nodes.every(n =>
      n.style?.shadow === null
      && n.style?.select?.glow === false
      && n.style?.hover?.glow === false
    )).toBe(true)
    const node = parseDocument(getSample('node')!.document)
    expect(node.nodes.find(n => n.id === 'follow-node')?.followHostId).toBe('follow-host')
    expect(node.paths?.find(p => p.id === 'follow-trail')?.followHostId).toBe('follow-host')
    expect(node.nodes.find(n => n.id === 'shape-circle-type')?.type).toBe('tool')
    expect(node.nodes.find(n => n.id === 'shape-diamond-type')?.type).toBe('decision')
    expect(node.nodes.find(n => n.id === 'shape-circle-data')?.data?.shape).toBe('circle')
    expect(node.nodes.find(n => n.id === 'shape-diamond-data')?.data?.shape).toBe('diamond')
    expect(node.nodes.some(n => n.id === 'shape-rect')).toBe(true)
    const path = parseDocument(getSample('path')!.document)
    expect(path.paths?.map(p => p.id).sort()).toEqual([
      'angled-path',
      'closed-fill',
      'cubicto-curve',
      'lineto-dash',
      'lineto-open',
      'locked-path',
      'quadto-curve',
    ])
    expect(path.paths?.some(p => p.style?.shapeKind === 'quadto')).toBe(true)
    expect(path.paths?.some(p => p.style?.shapeKind === 'cubicto')).toBe(true)
    expect(path.paths?.some(p => p.closed === true && p.style?.fill !== undefined)).toBe(true)
    expect(path.paths?.some(p => p.locked === true)).toBe(true)
    expect(path.paths?.some(p => (p.angle ?? 0) !== 0)).toBe(true)
    const shapeNode = parseDocument(getSample('shape-node')!.document)
    expect(shapeNode.shapeNodes?.map(s => s.id).sort()).toEqual([
      'angled-shape',
      'closed-fill',
      'cubicto-curve',
      'in-group',
      'lineto-open',
      'locked-shape',
      'quadto-curve',
    ])
    expect(shapeNode.shapeNodes?.some(s => s.closed === false)).toBe(true)
    expect(shapeNode.shapeNodes?.some(s => s.closed === undefined && s.style?.fill !== undefined)).toBe(true)
    expect(shapeNode.shapeNodes?.some(s => s.style?.shapeKind === 'quadto')).toBe(true)
    expect(shapeNode.shapeNodes?.some(s => s.style?.shapeKind === 'cubicto')).toBe(true)
    expect(shapeNode.shapeNodes?.some(s => s.locked === true)).toBe(true)
    expect(shapeNode.shapeNodes?.some(s => (s.angle ?? 0) !== 0)).toBe(true)
    expect(shapeNode.groups?.[0]?.id).toBe('band')
    expect(shapeNode.groups?.[0]?.memberIds).toContain('in-group')
    expect(shapeNode.shapeNodes?.find(s => s.id === 'in-group')?.groupId).toBe('band')
    const edge = parseDocument(getSample('edge')!.document)
    expect(edge.groups?.[0]?.id).toBe('band')
    expect(edge.groups?.[0]?.expanded).toBe(true)
    expect(edge.edges.some(e => e.from === 'a' && e.to === 'b')).toBe(true)
    expect(edge.edges.some(e => e.from === 'a' && e.to === 'out')).toBe(true)
    expect(edge.edges.some(e => e.from === 'band' && e.to === 'out')).toBe(true)
    expect(new Set(edge.edges.map(e => e.style?.route).filter(Boolean)).size).toBeGreaterThanOrEqual(10)
    const dualDefault = edge.edges.find(e => e.id === 'e-dualDef')
    expect(dualDefault?.label).toBe('label')
    expect(dualDefault?.label2).toBe('label2')
    expect(dualDefault?.style?.labelSide).toBeUndefined()
    expect(dualDefault?.style?.label2Side).toBeUndefined()
    const dualStyled = edge.edges.find(e => e.id === 'e-dualStyled')
    expect(dualStyled?.label).toBe('primary')
    expect(dualStyled?.label2).toBe('secondary')
    expect(dualStyled?.style?.labelSide).toBe('pathRight')
    expect(dualStyled?.style?.label2Side).toBe('pathLeft')
    const dualRot = edge.edges.find(e => e.id === 'e-dualRot')
    expect(dualRot?.label).toBe('along')
    expect(dualRot?.label2).toBe('tilt')
    expect(dualRot?.style?.labelRotatable).toBe(true)
    expect(dualRot?.style?.label2Angle).toBe(-12)
    expect(getSample('edge')!.description).toMatch(/dual label/)
    const group = parseDocument(getSample('group')!.document)
    expect(group.groups?.[0]?.expanded).toBe(true)
    expect(group.groups?.map(g => g.id).sort()).toEqual(['band', 'band2'])
    expect(group.edges.some(e => e.from === 'band' && e.to === 'band2')).toBe(true)
    expect(group.edges.some(e => e.from === 'band' && e.to === 'outside')).toBe(true)
    expect(group.groups?.[0]?.style?.labelPosition).toBe('top')
    const alarm = parseDocument(getSample('alarm')!.document)
    expect(alarm.nodes.some(n => (n.alarms?.length ?? 0) > 0)).toBe(true)
    const sub = parseDocument(getSample('subnetwork')!.document)
    expect(sub.nodes.some(n => n.networkId === 'team-a')).toBe(true)
    expect(sub.networks?.['team-a']).toBeDefined()
  })

  it('registers the agents group with code agents, subagent, and skill workflow', () => {
    const groupSamples = listSamples().filter(s => s.group === 'agents')
    expect(groupSamples.map(s => s.id)).toEqual(['code-agents', 'subagent', 'skill-workflow'])

    for (const sample of groupSamples) {
      const doc = parseDocument(sample.document)
      expect(doc.nodes.every(n => n.x !== undefined && n.y !== undefined)).toBe(true)
    }

    const codeAgents = parseDocument(groupSamples[0]!.document)
    expect(codeAgents.nodes.filter(n => n.type === 'agent').length).toBeGreaterThanOrEqual(5)
    expect(codeAgents.nodes.every(n => n.icon === undefined)).toBe(true)
    expect(codeAgents.nodes.length).toBeLessThanOrEqual(15)

    const subDoc = parseDocument(groupSamples[1]!.document)
    expect(subDoc.nodes.length + subDoc.edges.length).toBeLessThanOrEqual(15)
    const subAgent = subDoc.nodes.find(n => n.type === 'subagent')
    expect(subAgent?.networkId).toBe('agent-fleet')
    expect(subDoc.nodes.filter(n => n.type === 'agent').every(n => n.icon === undefined)).toBe(true)
    const fleet = subDoc.networks?.['agent-fleet']
    expect(fleet).toBeDefined()
    expect(fleet!.nodes.filter(n => n.type === 'agent')).toHaveLength(6)

    const workflow = parseDocument(groupSamples[2]!.document)
    expect(workflow.nodes.every(n => n.icon === undefined)).toBe(true)
    // Two skill pipelines, each group chaining its own stages in member order.
    const groups = workflow.groups ?? []
    expect(groups.map(g => g.label)).toEqual(['Brainstorming', 'Spec Kit'])
    expect(groups.every(g => g.expanded === true)).toBe(true)
    expect(groups.map(g => g.memberIds.length)).toEqual([8, 7])
    for (const group of groups) {
      const members = new Set(group.memberIds)
      const chain = workflow.edges.filter(e => members.has(e.from) && members.has(e.to))
      expect(chain.map(e => e.from)).toEqual(group.memberIds.slice(0, -1))
      expect(chain.map(e => e.to)).toEqual(group.memberIds.slice(1))
    }
  })

  it('registers the DSH event topology and live session sample in its own group', () => {
    const dshSamples = listSamples().filter(s => s.group === 'dsh')
    expect(dshSamples.map(s => s.id)).toEqual(['dsh-boot', 'dsh-event-topo', 'dsh-session'])

    const boot = parseDocument(dshSamples[0]!.document)
    expect(boot.meta.kind).toBe('topology')
    expect(boot.nodes.filter(n => n.id.startsWith('phase:')).length).toBeGreaterThanOrEqual(4)
    expect(boot.networks?.['network:compose']).toBeDefined()
    expect(
      Object.keys(boot.networks ?? {}).some(key => key.startsWith('network:layer:')),
    ).toBe(true)

    const sample = getSample('dsh-event-topo')
    expect(sample?.reserved).toBeUndefined()
    const doc = parseDocument(sample!.document)
    expect(doc.nodes).toHaveLength(6)
    expect(doc.edges.filter(e => e.kind === 'lifecycle')).toHaveLength(5)
    expect(doc.edges.filter(e => e.kind === 'event')).toHaveLength(4)
    // The context mounts every core plugin; the loop drives the event edges.
    const mounts = doc.edges.filter(e => e.label === 'mount').map(e => e.to)
    expect([...mounts].sort()).toEqual(
      ['agent-loop', 'llm-adapter', 'session-log', 'tool-registry'].sort(),
    )
    expect(doc.nodes.every(n => n.icon === undefined)).toBe(true)
  })

  it('registers the live DSH session sample with a parseable placeholder', () => {
    const sample = getSample('dsh-session')
    expect(sample?.live).toBe('dsh-sessions')
    const doc = parseDocument(sample!.document)
    expect(doc.meta.kind).toBe('topology')
    expect(doc.nodes.every(n => n.x !== undefined && n.y !== undefined)).toBe(true)
    expect(doc.nodes.some(n => n.label === 'No dsh web connected')).toBe(true)
  })

  it('registers the flows group with nine flowchart samples', () => {
    const flowSamples = listSamples().filter(s => s.group === 'flows')
    expect(flowSamples.map(s => s.id)).toEqual([
      'flow-linear',
      'flow-decision',
      'flow-feedback',
      'flow-swimlane',
      'flow-fan-in',
      'flow-data',
      'flow-state',
      'flow-process',
      'flow-loop',
    ])

    for (const sample of flowSamples) {
      const doc = parseDocument(sample.document)
      expect(doc.meta.kind).toBe('flow')
      expect(doc.nodes.every(n => n.x !== undefined && n.y !== undefined)).toBe(true)
      expect(doc.nodes.length).toBeLessThanOrEqual(9)
      expect(doc.edges.length).toBeLessThanOrEqual(12)
      expect(doc.nodes.every(n => n.data?.fill !== undefined)).toBe(true)
    }

    const swimlane = parseDocument(getSample('flow-swimlane')!.document)
    expect(swimlane.groups?.map(g => g.id).sort()).toEqual(['lane-eng', 'lane-ops'])
    expect(swimlane.groups?.every(g => g.expanded === true)).toBe(true)
    expect(swimlane.edges.some(e => e.label === 'HANDOFF')).toBe(true)

    const process = parseDocument(getSample('flow-process')!.document)
    expect(process.groups?.map(g => g.label)).toEqual([
      'Product',
      'Engineering',
      'Operations',
    ])

    const loop = parseDocument(getSample('flow-loop')!.document)
    expect(loop.nodes.some(n => n.id === 'hub')).toBe(true)
    expect(loop.edges.filter(e => e.kind === 'dep').length).toBe(5)
    expect(loop.edges.some(e => e.from === 'learn' && e.to === 'capture')).toBe(true)

    const feedback = parseDocument(getSample('flow-feedback')!.document)
    expect(feedback.edges.filter(e => e.kind === 'dep')).toHaveLength(1)
    expect(feedback.edges.find(e => e.kind === 'dep')?.style?.strokeDash).toEqual([5, 4])
  })

  it('registers the ADAS group with loadable samples', () => {
    const adasGroup = listSamples().filter(s => s.group === 'adas')
    expect(adasGroup.map(s => s.id)).toEqual([
      'adas-ego',
      'adas-agent',
      'adas-static',
      'adas-lane',
      'adas-map',
      'adas-occupancy-bev',
      'adas-fov',
      'adas-sensor',
    ])

    const pathSampleIds = ['adas-lane', 'adas-ego', 'adas-agent'] as const

    for (const sample of adasGroup) {
      expect(sample.reserved).toBeUndefined()
      const doc = parseDocument(sample.document)
      expect(doc.nodes.every(n => n.x !== undefined && n.y !== undefined)).toBe(true)
      expect(doc.nodes.every(n => n.data?.fill !== undefined)).toBe(true)
    }

    for (const id of pathSampleIds) {
      const doc = parseDocument(getSample(id)!.document)
      expect((doc.paths?.length ?? 0) >= 1).toBe(true)
      expect(doc.paths!.every(p => p.points.length >= 2)).toBe(true)
    }

    const ego = parseDocument(getSample('adas-ego')!.document)
    expect(ego.nodes.map(n => n.id)).toEqual([
      'ego-base',
      'ego-angle',
      'ego-length',
      'ego-animate',
      'ego-vector-car',
      'ego-bitmap',
      'ego-axle-frame',
      'ego-plan',
    ])
    expect(ego.edges).toHaveLength(0)
    expect(ego.paths).toHaveLength(1)
    expect(ego.paths![0]!.id).toBe('ego-plan-path')
    expect(ego.paths![0]!.followHostId).toBe('ego-plan')
    expect(ego.paths![0]!.style?.shapeKind).toBe('cubicto')
    expect(ego.paths![0]!.points).toHaveLength(7)

    const agent = parseDocument(getSample('adas-agent')!.document)
    expect(agent.nodes.map(n => n.data?.trackedObjectType)).toEqual([
      'EGO',
      'VEHICLE',
      'PEDESTRIAN',
      'BICYCLE',
      'TRUCK',
      'BUS',
      'UNCLASSIFIED',
    ])
    expect(agent.nodes.filter(n => n.data?.agentKind === 'dynamic')).toHaveLength(6)
    expect(agent.nodes.filter(n => n.data?.agentKind === 'static')).toHaveLength(0)
    const agentEgo = agent.nodes.find(n => n.id === 'ego')
    expect(agentEgo?.vectorImage).toBe('demo-ego-axle-frame')
    expect(agentEgo?.angleAnchor).toEqual({ u: 0.5, v: 0.82 })
    // Pacifica-scale: length 5.176 m → 80 px; width 2.297 m → ~35 px.
    expect(agentEgo?.h).toBe(80)
    expect(agentEgo?.w).toBe(Math.round(2.297 * (80 / 5.176)))
    expect(agentEgo?.data?.lengthM).toBe(5.176)
    expect(agentEgo?.data?.widthM).toBe(2.297)
    expect(agentEgo?.data?.axle).toBe('rear')
    expect(agentEgo?.data?.speedMs).toBe(16)
    expect(agentEgo?.label).toBe('Ego')
    expect(agentEgo?.label2).toBeUndefined()
    expect(agentEgo?.style?.labelPosition).toBeUndefined()
    const vehicle = agent.nodes.find(n => n.id === 'vehicle-1')
    expect(vehicle?.label).toBe('Vehicle')
    expect(vehicle?.label2).toBe('车辆')
    expect(vehicle?.data?.lengthM).toBe(4.5)
    expect(vehicle?.data?.widthM).toBe(2.0)
    expect(vehicle?.h).toBe(Math.round(4.5 * (80 / 5.176)))
    expect(vehicle?.w).toBe(Math.round(2.0 * (80 / 5.176)))
    expect(agent.nodes.find(n => n.id === 'truck-1')?.label2).toBe('卡车')
    expect(agent.nodes.find(n => n.id === 'bus-1')?.label2).toBe('公交车')
    expect(agent.nodes.find(n => n.id === 'unclassified-1')?.label2).toBe('未分类')
    const pedestrian = agent.nodes.find(n => n.id === 'pedestrian-1')
    expect(pedestrian?.label).toBe('Pedestrian')
    expect(pedestrian?.label2).toBe('行人')
    // Ped footprint is below the 16 px floor on both sides.
    expect(pedestrian?.w).toBe(16)
    expect(pedestrian?.h).toBe(16)
    const agentPaths = agent.paths ?? []
    expect(agentPaths).toHaveLength(9)
    const historyPaths = agentPaths.filter(p => p.id.endsWith('-history'))
    expect(historyPaths).toHaveLength(6)
    expect(historyPaths.map(p => p.followHostId)).toEqual([
      'vehicle-1',
      'pedestrian-1',
      'bicycle-1',
      'truck-1',
      'bus-1',
      'unclassified-1',
    ])
    expect(historyPaths.every(p => p.id === `${p.followHostId}-history`)).toBe(true)
    expect(historyPaths.every(p => (p.points?.length ?? 0) >= 2)).toBe(true)
    // Trails end at box center, run opposite heading, and clear the rear of tall boxes.
    for (const path of historyPaths) {
      const host = agent.nodes.find(n => n.id === path.followHostId)!
      const tip = path.points[path.points.length - 1]!
      expect(tip.x).toBeCloseTo((host.x ?? 0) + (host.w ?? 0) / 2, 5)
      expect(tip.y).toBeCloseTo((host.y ?? 0) + (host.h ?? 0) / 2, 5)
      const rad = ((host.angle ?? 0) * Math.PI) / 180
      const fwd = { x: Math.sin(rad), y: -Math.cos(rad) }
      const tail = path.points[0]!
      const back = { x: tip.x - tail.x, y: tip.y - tail.y }
      const trailLen = Math.hypot(back.x, back.y)
      const dot = back.x * fwd.x + back.y * fwd.y
      expect(dot, path.id).toBeGreaterThan(0)
      expect(trailLen, path.id).toBeGreaterThan((host.h ?? 0) * 0.5 + 32)
    }
    const predPaths = agentPaths.filter(p => p.id.startsWith('vehicle-1-pred-'))
    expect(predPaths.map(p => p.id)).toEqual([
      'vehicle-1-pred-go',
      'vehicle-1-pred-yield',
      'vehicle-1-pred-cutin',
    ])
    expect(predPaths.every(p => p.followHostId === 'vehicle-1')).toBe(true)
    expect(predPaths.map(p => p.style?.shapeKind)).toEqual(['lineto', 'lineto', 'quadto'])
    expect(predPaths.every(p => (p.points?.length ?? 0) >= 2)).toBe(true)
    // All dynamic agents: heading arrow + speed.
    for (const id of [
      'vehicle-1',
      'pedestrian-1',
      'bicycle-1',
      'truck-1',
      'bus-1',
      'unclassified-1',
    ] as const) {
      const node = agent.nodes.find(n => n.id === id)
      expect(node?.vectorImage, id).toBe('demo-heading-arrow')
      expect(typeof node?.data?.speedMs, id).toBe('number')
      expect(node?.angleAnchor, id).toBeDefined()
      expect(typeof node?.angle, id).toBe('number')
    }
    expect(agent.nodes.find(n => n.id === 'vehicle-1')?.angleAnchor).toEqual({
      u: 0.5,
      v: 0.82,
    })
    expect(agent.nodes.find(n => n.id === 'pedestrian-1')?.angleAnchor).toEqual({
      u: 0.5,
      v: 0.5,
    })

    const staticDoc = parseDocument(getSample('adas-static')!.document)
    expect(staticDoc.nodes.map(n => n.data?.trackedObjectType)).toEqual([
      'EGO',
      'CZONE_SIGN',
      'BARRIER',
      'TRAFFIC_CONE',
      'UNCLASSIFIED',
    ])
    expect(staticDoc.nodes.filter(n => n.data?.agentKind === 'static')).toHaveLength(4)
    expect(staticDoc.nodes.find(n => n.id === 'czone-1')?.label2).toBe('施工区标志牌')
    expect(staticDoc.nodes.find(n => n.id === 'barrier-1')?.label2).toBe('护栏')
    expect(staticDoc.nodes.find(n => n.id === 'cone-1')?.label2).toBe('交通锥')
    expect(staticDoc.nodes.find(n => n.id === 'unclassified-1')?.label2).toBe('未分类')
    expect(staticDoc.nodes.find(n => n.id === 'cone-1')?.vectorImage).toBeUndefined()
    expect(staticDoc.nodes.find(n => n.id === 'barrier-1')?.data?.speedMs).toBeUndefined()
    expect(staticDoc.nodes.find(n => n.id === 'ego')?.vectorImage).toBe('demo-ego-axle-frame')
    for (const id of ['ego-base', 'ego-angle', 'ego-length', 'ego-animate'] as const) {
      const node = ego.nodes.find(n => n.id === id)
      expect(node?.type).toBe('vehicle')
      expect(node?.angleAnchor).toEqual({ u: 0.5, v: 0.82 })
      expect(node?.w).toBe(40)
      expect(node?.h).toBe(80)
      expect(node?.vectorImage).toBe('demo-heading-arrow')
    }
    expect(ego.nodes.find(n => n.id === 'ego-base')?.angle).toBeUndefined()
    expect(ego.nodes.find(n => n.id === 'ego-angle')?.angle).toBe(30)
    expect(ego.nodes.find(n => n.id === 'ego-length')?.data?.speedMs).toBe(22)
    expect(ego.nodes.find(n => n.id === 'ego-animate')?.data?.vectorImagePhase).toBe(0)
    expect(ego.nodes.find(n => n.id === 'ego-vector-car')?.vectorImage).toBe('demo-ego-car-vector')
    expect(ego.nodes.find(n => n.id === 'ego-bitmap')?.vectorImage).toBe('demo-ego-car-bitmap')
    const axleFrame = ego.nodes.find(n => n.id === 'ego-axle-frame')
    expect(axleFrame?.vectorImage).toBe('demo-ego-axle-frame')
    expect(axleFrame?.angleAnchor).toEqual({ u: 0.5, v: 0.82 })
    expect(axleFrame?.angle).toBeUndefined()

    const lane = parseDocument(getSample('adas-lane')!.document)
    expect(lane.nodes.find(n => n.id === 'ego')?.vectorImage).toBe('demo-ego-axle-frame')
    expect(lane.nodes.find(n => n.id === 'ego')?.angle).toBeTypeOf('number')
    expect(lane.shapeNodes?.map(s => s.id).sort()).toEqual([
      'arrow-L1',
      'surf-L0',
      'surf-L1',
      'surf-L2',
    ])
    expect(lane.shapeNodes?.find(s => s.id === 'surf-L0')?.data?.laneKind).toBe('virtual')
    expect(lane.shapeNodes?.find(s => s.id === 'surf-L1')?.data?.laneKind).toBe('ego_occupancy')
    // S-curve ribbon: more than a 4-corner rectangle.
    expect((lane.shapeNodes?.find(s => s.id === 'surf-L1')?.points.length ?? 0)).toBeGreaterThan(8)
    expect(lane.paths?.find(p => p.id === 'cl-L1')?.data?.onRoute).toBe(true)
    expect(lane.paths?.find(p => p.id === 'cl-L1')?.style?.lineWidth).toBe(4)
    expect((lane.paths?.find(p => p.id === 'cl-L1')?.points.length ?? 0)).toBeGreaterThan(4)
    expect(lane.paths?.map(p => p.data?.boundaryKind).filter(Boolean).sort()).toEqual([
      'curb',
      'virtual',
      'white_dashed',
      'white_solid',
      'yellow_solid',
    ])
    expect(lane.nodes.filter(n => n.data?.kind === 'speed_limit')).toHaveLength(3)
    expect(lane.edges.filter(e => e.kind === 'successor')).toHaveLength(1)
    expect(lane.edges.find(e => e.id === 'succ-L1-L1n')?.style?.arrowTo).toBe(true)
    expect(lane.layers?.map(l => l.id)).toEqual(['ground', 'lanes', 'agents'])

    const agentDoc = parseDocument(getSample('adas-agent')!.document)
    expect(agentDoc.nodes.find(n => n.id === 'vehicle-1')?.alarms?.[0]?.message).toBe('0.94')
    expect(agentDoc.nodes.find(n => n.id === 'truck-1')?.data?.score).toBe(0.76)
    expect(agentDoc.nodes.find(n => n.id === 'unclassified-1')?.alarms?.[0]?.level).toBe('error')

    expect(getSample('adas-occupancy-bev')!.title).toBe('OCC')
    expect(getSample('adas-occupancy-bev')!.expandPartialDirty).toBeUndefined()
    const occ = parseDocument(getSample('adas-occupancy-bev')!.document)
    expect(occ.layers?.map(l => l.id)).toEqual(['occupancy', 'agents'])
    expect(occ.nodes.filter(n => n.type === 'occupancy')).toHaveLength(OCC_CELL_COUNT)
    expect(
      occ.nodes.filter(n => n.type === 'occupancy').every(n =>
        n.layerId === 'occupancy'
        && n.style?.showIcon === false
        && n.data?.occupancy !== undefined
      ),
    ).toBe(true)
    const kinds = new Set(
      occ.nodes.filter(n => n.type === 'occupancy').map(n => n.data?.occupancy),
    )
    expect(kinds.has(0)).toBe(true)
    expect(kinds.has(1)).toBe(true)
    expect(kinds.has(2)).toBe(true)
    expect(occ.nodes.filter(n => n.data?.role === 'detection').map(n => n.id).sort()).toEqual([
      'det-lead',
      'det-parked',
      'det-ped',
    ])
    const occEgo = occ.nodes.find(n => n.id === 'ego')
    expect(occEgo?.vectorImage).toBe('demo-ego-axle-frame')
    expect(occEgo?.data?.axle).toBe('rear')
    expect(occEgo?.layerId).toBe('agents')
    expect(occEgo?.angleAnchor).toEqual({ u: 0.5, v: 0.82 })

    expect(getSample('adas-map')!.title).toBe('Map')
    const map = parseDocument(getSample('adas-map')!.document)
    expect(map.nodes.filter(n => n.data?.role === 'sd_junction').map(n => n.id).sort()).toEqual([
      'sd-j1',
      'sd-j2',
      'sd-j3',
    ])
    expect(map.nodes.some(n => n.id === 'sd-ego')).toBe(true)
    expect(map.nodes.some(n => n.id === 'hd-ego')).toBe(true)
    expect(typeof map.nodes.find(n => n.id === 'sd-ego')!.angle).toBe('number')
    expect(typeof map.nodes.find(n => n.id === 'hd-ego')!.angle).toBe('number')
    expect(map.nodes.find(n => n.id === 'sd-ego')!.angle).toBe(
      map.nodes.find(n => n.id === 'hd-ego')!.angle,
    )
    expect((map.paths?.length ?? 0) >= 12).toBe(true)
    expect(map.shapeNodes!.filter(s => s.data?.role === 'hd_lane').length).toBeGreaterThanOrEqual(5)
    expect(map.shapeNodes!.filter(s => s.data?.role === 'hd_intersection').length).toBe(3)
    expect(map.shapeNodes!.some(s => s.data?.role === 'hd_stop_line')).toBe(true)
    expect(map.shapeNodes!.some(s => s.data?.role === 'hd_roadblock')).toBe(true)
    expect(map.shapeNodes!.some(s => s.data?.role === 'hd_walkway')).toBe(true)
    expect(map.shapeNodes!.some(s => s.data?.role === 'hd_carpark')).toBe(true)
    expect(map.shapeNodes!.some(s => s.data?.role === 'hd_pudo')).toBe(true)
    expect(map.edges.filter(e => e.kind === 'successor').map(e => e.id).sort()).toEqual([
      'hd-succ-j1-j2',
      'hd-succ-j2-j3',
      'sd-link-j1-j2',
      'sd-link-j2-j3',
    ])
    expect(map.nodes.filter(n => n.data?.role === 'hd_signal')).toHaveLength(3)
    expect(map.nodes.filter(n => n.data?.role === 'hd_hazard')).toHaveLength(3)

    expect(getSample('adas-fov')!.title).toBe('FOV')
    const fov = parseDocument(getSample('adas-fov')!.document)
    expect(fov.nodes.map(n => n.id)).toEqual(['ego', 'mount-lidar', 'mount-radar', 'mount-camera'])
    expect(fov.nodes.filter(n => n.data?.role === 'sensor_mount').every(n => n.followHostId === 'ego')).toBe(
      true,
    )
    expect(fov.shapeNodes?.map(s => s.id)).toEqual(['fov-lidar', 'fov-radar', 'fov-camera'])
    expect(fov.shapeNodes!.map(s => s.followHostId)).toEqual([
      'mount-lidar',
      'mount-radar',
      'mount-camera',
    ])
    expect(fov.shapeNodes!.every(s => (s.points?.length ?? 0) >= 3)).toBe(true)
    expect(fov.shapeNodes!.every(s => s.style?.fill !== undefined)).toBe(true)
    expect(
      fov.shapeNodes!.every(
        s =>
          (s.style?.select?.alpha ?? 0) > (s.style?.alpha ?? 0) &&
          (s.style?.hover?.alpha ?? 0) > (s.style?.alpha ?? 0),
      ),
    ).toBe(true)

    expect(getSample('adas-sensor')!.title).toBe('Sensor')
    const sensor = parseDocument(getSample('adas-sensor')!.document)
    const schemeIds = ['tesla', 'xpeng', 'im', 'huawei', 'xiaomi', 'waymo'] as const
    expect(sensor.nodes.filter(n => n.data?.role === 'ego').map(n => n.id)).toEqual(
      schemeIds.map(id => `${id}-ego`),
    )
    for (const id of schemeIds) {
      const egoId = `${id}-ego`
      const mounts = sensor.nodes.filter(n => n.data?.role === 'sensor_mount' && n.data?.scheme === id)
      expect(mounts.length).toBeGreaterThan(0)
      expect(mounts.every(n => n.followHostId === egoId)).toBe(true)
      const wedges = sensor.shapeNodes!.filter(s => s.data?.scheme === id)
      expect(wedges.length).toBeGreaterThan(0)
      expect(wedges.every(s => typeof s.followHostId === 'string' && s.followHostId.startsWith(`${id}-`))).toBe(
        true,
      )
    }
    expect(sensor.shapeNodes!.every(s => (s.points?.length ?? 0) >= 3)).toBe(true)
  })
})



