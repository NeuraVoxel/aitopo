import type { DemoSample } from '../types.ts'
import { webglEdgeSample } from './elements/edge.ts'
import { webglGroupSample } from './elements/group.ts'
import { webglHelloSample } from './elements/hello.ts'
import { webglNodeSample } from './elements/node.ts'
import { webglPathSample } from './elements/path.ts'
import { webglFlowLinearSample } from './flows/linear.ts'
import { webglPoseStreamSample } from './pose-stream.ts'
import { webglProjectionSample } from './projection.ts'
import { webglAdasSample } from './verticals/adas.ts'
import { webglDatacenterSample } from './verticals/datacenter.ts'
import { webglRobotSample } from './verticals/robot.ts'

/** Ordered WebGL curriculum: elements → projection → verticals → flows. */
export const webglSamples: readonly DemoSample[] = [
  webglHelloSample,
  webglNodeSample,
  webglEdgeSample,
  webglGroupSample,
  webglPathSample,
  webglProjectionSample,
  webglPoseStreamSample,
  webglAdasSample,
  webglDatacenterSample,
  webglRobotSample,
  webglFlowLinearSample,
]
