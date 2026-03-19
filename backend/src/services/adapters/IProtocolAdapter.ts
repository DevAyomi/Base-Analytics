export interface ProtocolPosition {
  protocolName: string;
  type: 'Lending' | 'Borrowing' | 'Liquidity' | 'Staking' | 'Wallet';
  valueUsd: number;
  assets: {
    symbol: string;
    amount: string;
    valueUsd: number;
  }[];
  riskIndicators?: {
    label: string;
    value: string;
    level: 'safe' | 'warning' | 'critical';
  }[];
}

export interface IProtocolAdapter {
  protocolName: string;
  getUserPositions(walletAddress: string): Promise<ProtocolPosition[]>;
}
