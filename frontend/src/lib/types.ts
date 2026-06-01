export interface UserLite {
  id: string;
  name: string;
  role: string;
  department: string;
  ceiling_level: number;
  compliance_clearance: string[];
}

export interface Funnel {
  total_nodes: number;
  after_bfs: number;
  after_zone2: number;
  after_check1_isolation: number;
  after_check2_compliance: number;
  after_check3_permission: number;
  after_check4_temporal: number;
  after_check5_derivability: number;
}

export interface Candidate {
  id: string;
  type: "CONSTRAINT" | "DECISION" | "ANTI_PATTERN" | "FACT";
  title: string;
  content: string;
  importance: number;
  zone: number;
  zone_label: string;
  hierarchy_level: number;
  department: string | null;
  distance_from_entry: number;
  compression_hint: string;
  came_from_zone2: boolean;
}

export interface RemovedNode {
  id: string;
  title: string;
  type: string;
  department: string | null;
  compliance_tags: string[];
  hierarchy_level_id: string;
  status: string;
  derivability_score: number;
}

export type RemovedByCheck = Record<string, RemovedNode[]> | null;

export interface PipelineResult {
  user: string;
  user_name: string;
  role: string;
  department: string;
  ceiling_level: number;
  compliance_clearance: string[];
  entry_point: string;
  entry_point_name: string;
  backend: string;
  zero_llm: boolean;
  pipeline_timing: Record<string, number>;
  funnel: Funnel;
  bfs: {
    reachable_levels: string[];
    allowed_levels: string[];
    ancestors: string[];
    department_subtree: string[];
  };
  candidate_count: number;
  candidate_set: Candidate[];
  candidate_groups: Record<string, Candidate[]>;
  removed_by_check: RemovedByCheck;
}

export interface GraphLevel {
  id: string;
  level_number: number;
  level_name: string;
  department: string | null;
  parent_ids: string[];
  zone: number;
  node_count: number;
}
