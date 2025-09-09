import React, { useCallback, useMemo } from "react";
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  addEdge,
  useEdgesState,
  useNodesState,
  Position,
  Handle
} from "reactflow";
import "reactflow/dist/style.css";

/**
 * Pipeline Canvas — drag/drop devices, uniform sizing, and connections
 * - Normalized node size so every SVG appears consistent regardless of its original viewBox
 * - Snap-to-grid + zoom/pan + connection validation via left/right/top/bottom ports
 * - Palette on the left: drag device type into the canvas
 */

const NODE_W = 140; // uniform width for all devices
const NODE_H = 90;  // uniform height for all devices

/** Generic wrapper that constrains any inner SVG into a unified box */
function DeviceFrame({ children, label }: { children: React.ReactNode; label?: string }) {
  return (
    <div className="rounded-2xl shadow-sm border border-slate-300 bg-white/70 p-2 flex flex-col items-center justify-center"
         style={{ width: NODE_W, height: NODE_H }}>
      <div style={{ width: "100%", height: "100%" }}>
        {children}
      </div>
      {label ? (
        <div className="text-[10px] text-slate-600 mt-1 -mb-1 select-none">{label}</div>
      ) : null}
    </div>
  );
}

/** ===== Normalized icons (viewBox 0..100) ===== */
const TankIcon = () => (
  <svg viewBox="0 0 100 100" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">
    <defs>
      <linearGradient id="tankMetal1" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#f8fafc"/>
        <stop offset="25%" stopColor="#e2e8f0"/>
        <stop offset="75%" stopColor="#cbd5e1"/>
        <stop offset="100%" stopColor="#94a3b8"/>
      </linearGradient>
      <filter id="shadow1">
        <feDropShadow dx="1" dy="2" stdDeviation="1.5" floodColor="#64748b" floodOpacity="0.3"/>
      </filter>
    </defs>
    {/* Body */}
    <rect x="10" y="10" width="80" height="80" fill="url(#tankMetal1)" stroke="#475569" strokeWidth="1" filter="url(#shadow1)"/>
    <line x1="10" y1="25" x2="90" y2="25" stroke="#475569" strokeWidth="1"/>
    <line x1="10" y1="75" x2="90" y2="75" stroke="#475569" strokeWidth="1"/>
    {/* Rails */}
    <g stroke="#475569" strokeWidth="2">
      <line x1="20" y1="0" x2="80" y2="0"/>
      <line x1="20" y1="0" x2="20" y2="10"/>
      <line x1="40" y1="0" x2="40" y2="10"/>
      <line x1="60" y1="0" x2="60" y2="10"/>
      <line x1="80" y1="0" x2="80" y2="10"/>
    </g>
    {/* Ports */}
    <line x1="0" y1="50" x2="10" y2="50" stroke="#475569" strokeWidth="2" strokeLinecap="round"/>
    <circle cx="0" cy="50" r="3" fill="#475569"/>
    <line x1="90" y1="50" x2="100" y2="50" stroke="#475569" strokeWidth="2" strokeLinecap="round"/>
    <circle cx="100" cy="50" r="3" fill="#475569"/>
  </svg>
);

const BlockValveIcon = () => (
  <svg viewBox="0 0 100 100" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">
    <defs>
      <linearGradient id="blockMetal1" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#f8fafc"/>
        <stop offset="25%" stopColor="#e2e8f0"/>
        <stop offset="75%" stopColor="#cbd5e1"/>
        <stop offset="100%" stopColor="#94a3b8"/>
      </linearGradient>
      <filter id="blockShadow1">
        <feDropShadow dx="1" dy="2" stdDeviation="1.5" floodColor="#64748b" floodOpacity="0.3"/>
      </filter>
    </defs>
    {/* Left lead */}
    <circle cx="5" cy="50" r="3" fill="#374151"/>
    <line x1="8" y1="50" x2="35" y2="50" stroke="#475569" strokeWidth="2"/>
    {/* Double wedge */}
    <path d="M35,30 L35,70 L55,50 Z" stroke="#475569" strokeWidth="2" fill="url(#blockMetal1)" filter="url(#blockShadow1)"/>
    <path d="M55,50 L75,70 L75,30 Z" stroke="#475569" strokeWidth="2" fill="url(#blockMetal1)" filter="url(#blockShadow1)"/>
    <line x1="75" y1="30" x2="75" y2="70" stroke="#475569" strokeWidth="2"/>
    <line x1="75" y1="50" x2="95" y2="50" stroke="#475569" strokeWidth="2"/>
    <circle cx="97" cy="50" r="3" fill="#374151"/>
  </svg>
);

const CheckValveIcon = () => (
  <svg viewBox="0 0 100 100" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">
    <defs>
      <linearGradient id="checkMetal1" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#f8fafc"/>
        <stop offset="25%" stopColor="#e2e8f0"/>
        <stop offset="75%" stopColor="#cbd5e1"/>
        <stop offset="100%" stopColor="#94a3b8"/>
      </linearGradient>
    </defs>
    <circle cx="5" cy="50" r="3" fill="#374151"/>
    <line x1="8" y1="50" x2="30" y2="50" stroke="#475569" strokeWidth="2"/>
    <line x1="30" y1="30" x2="30" y2="70" stroke="#475569" strokeWidth="2"/>
    <line x1="30" y1="30" x2="80" y2="70" stroke="#059669" strokeWidth="4"/>
    <path d="M70,70 L80,70 L74,62" stroke="#059669" strokeWidth="4" fill="#059669"/>
    <line x1="80" y1="30" x2="80" y2="70" stroke="#475569" strokeWidth="2"/>
    <line x1="80" y1="50" x2="95" y2="50" stroke="#475569" strokeWidth="2"/>
    <circle cx="97" cy="50" r="3" fill="#374151"/>
  </svg>
);

const FlowMeterIcon = () => (
  <svg viewBox="0 0 100 100" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">
    <defs>
      <linearGradient id="flowMetal1" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#f8fafc"/>
        <stop offset="25%" stopColor="#e2e8f0"/>
        <stop offset="75%" stopColor="#cbd5e1"/>
        <stop offset="100%" stopColor="#94a3b8"/>
      </linearGradient>
    </defs>
    <rect x="20" y="15" width="60" height="40" stroke="#475569" strokeWidth="2" fill="url(#flowMetal1)"/>
    <text x="50" y="35" textAnchor="middle" dominantBaseline="middle" fontSize="20" fontFamily="Arial" fill="#374151">M</text>
    <line x1="50" y1="55" x2="50" y2="85" stroke="#475569" strokeWidth="2"/>
    <circle cx="50" cy="90" r="3" fill="#374151"/>
  </svg>
);

const StationPipeIcon = () => (
  <svg viewBox="0 0 100 100" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">
    <rect x="15" y="45" width="70" height="10" rx="5" ry="5" fill="#e2e8f0" stroke="#475569"/>
    <circle cx="5" cy="50" r="3" fill="#475569"/>
    <circle cx="95" cy="50" r="3" fill="#475569"/>
  </svg>
);

const MainlinePipeIcon = () => (
  <svg viewBox="0 0 100 100" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">
    <path d="M0,45 L15,48 L15,52 L0,55 Z" fill="#e2e8f0" stroke="#475569"/>
    <rect x="15" y="48" width="70" height="4" fill="#e2e8f0" stroke="#475569"/>
    <path d="M100,45 L85,48 L85,52 L100,55 Z" fill="#e2e8f0" stroke="#475569"/>
    <circle cx="0" cy="50" r="3" fill="#475569"/>
    <circle cx="100" cy="50" r="3" fill="#475569"/>
  </svg>
);

const DeliveryIcon = () => (
  <svg viewBox="0 0 100 100" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">
    {/* Funnel */}
    <rect x="20" y="10" width="60" height="6" fill="#cbd5e1" stroke="#475569"/>
    <path d="M20,16 L40,45 L60,45 L80,16 Z" fill="#e2e8f0" stroke="#475569"/>
    <rect x="40" y="45" width="20" height="24" fill="#e2e8f0" stroke="#475569"/>
    {/* Top and bottom connectors */}
    <circle cx="50" cy="5" r="3" fill="#475569"/>
    <line x1="50" y1="6" x2="50" y2="10" stroke="#475569" strokeWidth="2"/>
    <line x1="50" y1="69" x2="50" y2="95" stroke="#475569" strokeWidth="2"/>
    <circle cx="50" cy="97" r="3" fill="#475569"/>
  </svg>
);

const PigReceiverIcon = () => (
  <svg viewBox="0 0 100 100" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">
    <rect x="15" y="38" width="8" height="24" fill="#e2e8f0" stroke="#475569"/>
    <rect x="8" y="35" width="28" height="30" fill="#e2e8f0" stroke="#475569"/>
    <polygon points="36,35 66,42 66,58 36,65" fill="#e2e8f0" stroke="#475569"/>
    <rect x="66" y="42" width="18" height="16" fill="#e2e8f0" stroke="#475569"/>
    <circle cx="0" cy="50" r="3" fill="#475569"/>
    <line x1="0" y1="50" x2="8" y2="50" stroke="#475569" strokeWidth="2"/>
    <line x1="84" y1="48" x2="100" y2="48" stroke="#475569" strokeWidth="2"/>
    <circle cx="100" cy="48" r="3" fill="#475569"/>
  </svg>
);

const SensorIcon = () => (
  <svg viewBox="0 0 100 100" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">
    <circle cx="50" cy="40" r="22" fill="#e2e8f0" stroke="#475569"/>
    <text x="50" y="40" textAnchor="middle" dominantBaseline="middle" fontSize="10" fontFamily="Arial" fontWeight="bold" fill="#374151">S&S\nType</text>
    <line x1="50" y1="62" x2="50" y2="84" stroke="#475569" strokeWidth="2"/>
    <circle cx="50" cy="88" r="3" fill="#374151"/>
  </svg>
);

/** Custom node with four connection handles */
function DeviceNode({ data, selected }: any) {
  const { type, label } = data || {};

  const icon = useMemo(() => {
    switch (type) {
      case "tank": return <TankIcon/>;
      case "block_valve": return <BlockValveIcon/>;
      case "check_valve": return <CheckValveIcon/>;
      case "flow_meter": return <FlowMeterIcon/>;
      case "station_pipe": return <StationPipeIcon/>;
      case "mainline_pipe": return <MainlinePipeIcon/>;
      case "delivery": return <DeliveryIcon/>;
      case "pig_receiver": return <PigReceiverIcon/>;
      case "sensor": return <SensorIcon/>;
      default:
        return (
          <svg viewBox="0 0 100 100" width="100%" height="100%">
            <rect x="15" y="15" width="70" height="70" rx="8" fill="#e2e8f0" stroke="#475569"/>
            <text x="50" y="55" textAnchor="middle" fontSize="10" fill="#334155">{type || "device"}</text>
          </svg>
        );
    }
  }, [type]);

  return (
    <div className={`device-node ${selected ? "ring-2 ring-sky-400" : ""}`}>
      {/* Ports on four sides for flexible connections */}
      <Handle type="target" position={Position.Left} id="inL" style={{ background: "#0ea5e9", width: 8, height: 8 }}/>
      <Handle type="source" position={Position.Right} id="outR" style={{ background: "#0ea5e9", width: 8, height: 8 }}/>
      <Handle type="target" position={Position.Top} id="inT" style={{ background: "#0ea5e9", width: 8, height: 8 }}/>
      <Handle type="source" position={Position.Bottom} id="outB" style={{ background: "#0ea5e9", width: 8, height: 8 }}/>

      <DeviceFrame label={label}>{icon}</DeviceFrame>
    </div>
  );
}

const nodeTypes = { device: DeviceNode };

const initialNodes = [
  { id: "n1", type: "device", position: { x: 80, y: 120 }, data: { type: "tank", label: "Tank" } },
  { id: "n2", type: "device", position: { x: 300, y: 120 }, data: { type: "block_valve", label: "Block Valve" } },
  { id: "n3", type: "device", position: { x: 520, y: 120 }, data: { type: "mainline_pipe", label: "Mainline Pipe" } },
  { id: "n4", type: "device", position: { x: 740, y: 120 }, data: { type: "check_valve", label: "Check Valve" } }
];

export default function PipelineCanvas() {
  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);

  const onConnect = useCallback((params) => setEdges((eds) => addEdge({ ...params, animated: true }, eds)), []);

  const onDragOver = useCallback((evt: DragEvent) => {
    evt.preventDefault();
    if (evt.dataTransfer) evt.dataTransfer.dropEffect = "move";
  }, []);

  const labelFromType = (t: string) => (
    {
      tank: "Tank",
      block_valve: "Block Valve",
      check_valve: "Check Valve",
      flow_meter: "Flow Meter",
      station_pipe: "Station Pipe",
      mainline_pipe: "Mainline Pipe",
      delivery: "Delivery",
      pig_receiver: "Pig Receiver",
      sensor: "Signals & Sensors",
    }[t] || t
  );

  const onDrop = useCallback((evt: DragEvent) => {
    evt.preventDefault();
    const bounds = (evt.target as HTMLElement).closest(".react-flow__renderer")?.getBoundingClientRect() || (evt.currentTarget as HTMLElement).getBoundingClientRect();
    // @ts-ignore
    const reactFlowBounds = bounds;
    // @ts-ignore
    const type = evt.dataTransfer?.getData("application/pipeline-device");
    if (!type) return;
    const position = { x: evt.clientX - reactFlowBounds.left, y: evt.clientY - reactFlowBounds.top };
    const id = `n_${Date.now()}`;
    setNodes((nds) => nds.concat({ id, type: "device", position, data: { type, label: labelFromType(type) } }));
  }, [setNodes]);

  return (
    <div className="w-full h-full grid grid-cols-[220px_1fr]">
      {/* Palette */}
      <aside className="p-3 border-r bg-slate-50/70">
        <h3 className="text-sm font-semibold text-slate-700 mb-3">Device Palette</h3>

        <PaletteItem type="tank" label="Tank"/>
        <PaletteItem type="block_valve" label="Block Valve"/>
        <PaletteItem type="check_valve" label="Check Valve"/>
        <PaletteItem type="flow_meter" label="Flow Meter"/>
        <PaletteItem type="station_pipe" label="Station Pipe"/>
        <PaletteItem type="mainline_pipe" label="Mainline Pipe"/>
        <PaletteItem type="delivery" label="Delivery"/>
        <PaletteItem type="pig_receiver" label="Pig Receiver"/>
        <PaletteItem type="sensor" label="Signals & Sensors"/>

        <p className="text-xs text-slate-500 mt-4 leading-relaxed">
          All nodes use a normalized <code>viewBox</code> (0–100) and render inside a
          {" "}<code>{`{${NODE_W}×${NODE_H}}`}</code> frame for consistent sizing. Use any side port to connect.
        </p>
      </aside>

      {/* Canvas */}
      <div className="h-[80vh]">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onDrop={onDrop as any}
          onDragOver={onDragOver as any}
          fitView
          snapToGrid
          snapGrid={[10, 10]}
          minZoom={0.3}
          maxZoom={2}
        >
          <MiniMap nodeStrokeColor="#0ea5e9" nodeColor="#bae6fd"/>
          <Controls />
          <Background gap={16} />
        </ReactFlow>
      </div>
    </div>
  );
}

function PaletteItem({ type, label }: { type: string; label: string }) {
  const onDragStart = (evt: React.DragEvent) => {
    evt.dataTransfer.setData("application/pipeline-device", type);
    evt.dataTransfer.effectAllowed = "move";
  };
  return (
    <div
      draggable
      onDragStart={onDragStart}
      className="mb-2 cursor-grab active:cursor-grabbing select-none flex items-center gap-2 px-2 py-1 rounded-md hover:bg-slate-100 border border-slate-200"
    >
      <div className="w-3 h-3 rounded-full bg-sky-400" />
      <span className="text-sm text-slate-700">{label}</span>
    </div>
  );
}
