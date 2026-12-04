import { alarmSample } from './elements/alarm.ts'
import { codeAgentsSample } from './agents/code-agents.ts'
import { skillWorkflowSample } from './agents/skill-workflow.ts'
import { dshBootSample } from './dsh/boot.ts'
import { subagentSample } from './agents/subagent.ts'
import { edgeSample } from './elements/edge.ts'
import { groupSample } from './elements/group.ts'
import { layerSample } from './elements/layer.ts'
import { nodeSample } from './elements/node.ts'
import { pathSample } from './elements/path.ts'
import { shapeNodeSample } from './elements/shape-node.ts'
import { subnetworkSample } from './elements/subnetwork.ts'
import { adasSamples } from './adas/index.ts'
import { businessPlaceholders } from './business/placeholders.ts'
import { dshEventTopoSample } from './dsh/event-topo.ts'
import { dshSessionSample } from './dsh/session.ts'
import { flowDataSample } from './flows/data-flow.ts'
import { flowDecisionSample } from './flows/decision.ts'
import { flowFanInSample } from './flows/fan-in.ts'
import { flowFeedbackSample } from './flows/feedback.ts'
import { flowLinearSample } from './flows/linear.ts'
import { flowLoopSample } from './flows/loop.ts'
import { flowProcessSample } from './flows/process.ts'
import { flowStateSample } from './flows/state.ts'
import { flowSwimlaneSample } from './flows/swimlane.ts'
import { helloWorldSample } from './elements/hello-world.ts'
import { perfGridSample } from './elements/perf-grid.ts'
import { webglSamples } from './webgl/index.ts'
import type { DemoSample } from './types.ts'

export type { DemoSample, DemoSampleGroupId } from './types.ts'

export const DEFAULT_SAMPLE_ID = 'hello-world'

const SAMPLES: readonly DemoSample[] = [
  helloWorldSample,
  nodeSample,
  edgeSample,
  pathSample,
  shapeNodeSample,
  layerSample,
  groupSample,
  alarmSample,
  subnetworkSample,
  perfGridSample,
  ...webglSamples,
  ...adasSamples,
  codeAgentsSample,
  subagentSample,
  skillWorkflowSample,
  dshBootSample,
  dshEventTopoSample,
  dshSessionSample,
  flowLinearSample,
  flowDecisionSample,
  flowFeedbackSample,
  flowSwimlaneSample,
  flowFanInSample,
  flowDataSample,
  flowStateSample,
  flowProcessSample,
  flowLoopSample,
  ...businessPlaceholders,
]

/** Ordered demo catalog: elements, ADAS, agents, DSH, flows, then business rows. */
export function listSamples(): readonly DemoSample[] {
  return SAMPLES
}

/** Lookup a sample by id. */
export function getSample(id: string): DemoSample | undefined {
  return SAMPLES.find(s => s.id === id)
}
