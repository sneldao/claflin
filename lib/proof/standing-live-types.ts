export interface LiveValueMap {
  [key: string]: string | number | boolean | null;
}

export interface LiveMandateState {
  id: 'threshold' | 'stale-feed';
  title: string;
  reactiveAddress: string;
  vaultAddress: string;
  reactive: LiveValueMap;
  vault: LiveValueMap;
  economics: {
    reactiveReserveWei: string | null;
    reactiveDebtWei: string | null;
    vaultReserveWei: string | null;
    vaultDebtWei: string | null;
  };
  errors: string[];
}

export interface StandingLiveResponse {
  ok: boolean;
  generatedAt: number;
  networks: {
    baseSepolia: { chainId: number; rpc: string; reachable: boolean };
    lasna: { chainId: number; rpc: string; reachable: boolean };
  };
  mandates: LiveMandateState[];
  error?: string;
}
