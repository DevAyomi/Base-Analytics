import { ethers } from 'ethers';
import { IProtocolAdapter, ProtocolPosition } from './IProtocolAdapter';
import { querySubgraph } from '../subgraphClient';

// Aave V3 Base Subgraph ID
const AAVE_SUBGRAPH_ID = process.env.AAVE_SUBGRAPH_ID || 'GQFbb95cE6d8mV989mL5figjaGaKCQB3xqYrr1bRyXqF';

// GraphQL query to get all user reserves in Aave V3 Base
const USER_RESERVES_QUERY = `
  query GetAaveUserReserves($user: String!) {
    userReserves(
      where: { user: $user }
      first: 100
    ) {
      id
      currentATokenBalance
      currentVariableDebt
      currentStableDebt
      reserve {
        symbol
        decimals
      }
    }
  }
`;

// RPC Fallback: Aave V3 Pool on Base
const AAVE_POOL_ADDRESS = '0xA238Dd80C259a72e81d7e4664a9801593F98d1c5';
const AAVE_POOL_ABI = [
  "function getUserAccountData(address user) view returns (uint256 totalCollateralBase, uint256 totalDebtBase, uint256 availableBorrowsBase, uint256 currentLiquidationThreshold, uint256 ltv, uint256 healthFactor)"
];

export class AaveAdapter implements IProtocolAdapter {
  protocolName = 'Aave V3';
  private provider = new ethers.JsonRpcProvider(process.env.BASE_RPC_URL || 'https://base.llamarpc.com');

  async getUserPositions(walletAddress: string): Promise<ProtocolPosition[]> {
    // --- Subgraph First ---
    try {
      const data = await querySubgraph(
        AAVE_SUBGRAPH_ID,
        USER_RESERVES_QUERY,
        { user: walletAddress.toLowerCase() }
      );

      const userReserves: any[] = data?.userReserves || [];
      console.log(`[AaveAdapter] Subgraph returned ${userReserves.length} reserves for ${walletAddress}`);

      if (userReserves.length > 0) {
        const positions: ProtocolPosition[] = [];

        userReserves.forEach((res: any) => {
          const symbol = res.reserve?.symbol || 'Unknown';
          const decimals = res.reserve?.decimals || 18;
          
          const aTokenBalance = Number(BigInt(res.currentATokenBalance)) / Math.pow(10, decimals);
          const variableDebt = Number(BigInt(res.currentVariableDebt)) / Math.pow(10, decimals);
          const stableDebt = Number(BigInt(res.currentStableDebt)) / Math.pow(10, decimals);
          const totalDebt = variableDebt + stableDebt;

          if (aTokenBalance > 0) {
            positions.push({
              protocolName: this.protocolName,
              type: 'Lending',
              valueUsd: 0, 
              assets: [{ symbol, amount: aTokenBalance.toFixed(6), valueUsd: 0 }],
              riskIndicators: [{ label: 'Type', value: 'Supplied', level: 'safe' }]
            });
          }

          if (totalDebt > 0) {
            positions.push({
              protocolName: this.protocolName,
              type: 'Borrowing',
              valueUsd: 0,
              assets: [{ symbol, amount: totalDebt.toFixed(6), valueUsd: 0 }],
              riskIndicators: [{ label: 'Type', value: 'Borrowed', level: 'warning' }]
            });
          }
        });

        return positions;
      }

      console.log(`[AaveAdapter] No active Aave positions in subgraph for ${walletAddress}`);
      return [];
    } catch (subgraphError: any) {
      console.warn(`[AaveAdapter] Subgraph failed, falling back to RPC: ${subgraphError.message}`);
    }

    // --- RPC Fallback: Get aggregate account data ---
    try {
      const pool = new ethers.Contract(AAVE_POOL_ADDRESS, AAVE_POOL_ABI, this.provider);
      const { totalCollateralBase, totalDebtBase, healthFactor } = await pool.getUserAccountData(walletAddress);

      const collateralUsd = Number(totalCollateralBase) / 1e8; // Base unit is USD with 8 decimals
      const debtUsd = Number(totalDebtBase) / 1e8;
      const hf = Number(healthFactor) / 1e18;

      if (collateralUsd === 0 && debtUsd === 0) return [];

      const positions: ProtocolPosition[] = [];
      if (collateralUsd > 0) {
        positions.push({
          protocolName: this.protocolName,
          type: 'Lending',
          valueUsd: collateralUsd,
          assets: [{ symbol: 'Collateral', amount: `$${collateralUsd.toFixed(2)}`, valueUsd: collateralUsd }],
          riskIndicators: [{ label: 'Health Factor', value: hf.toFixed(2), level: hf > 1.5 ? 'safe' : 'warning' }]
        });
      }
      if (debtUsd > 0) {
        positions.push({
          protocolName: this.protocolName,
          type: 'Borrowing',
          valueUsd: -debtUsd,
          assets: [{ symbol: 'Debt', amount: `$${debtUsd.toFixed(2)}`, valueUsd: debtUsd }],
          riskIndicators: [{ label: 'Health Factor', value: hf.toFixed(2), level: hf > 1.5 ? 'safe' : 'warning' }]
        });
      }

      console.log(`[AaveAdapter] RPC fallback returned ${positions.length} positions`);
      return positions;
    } catch (rpcError: any) {
      console.error(`[AaveAdapter] RPC fallback also failed: ${rpcError.message}`);
      return [];
    }
  }
}
