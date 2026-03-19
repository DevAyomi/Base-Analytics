import { ethers } from 'ethers';
import { IProtocolAdapter, ProtocolPosition } from './IProtocolAdapter';
import { querySubgraph } from '../subgraphClient';

// Aerodrome's subgraph ID on The Graph decentralized network
const AERODROME_SUBGRAPH_ID = process.env.AERODROME_SUBGRAPH_ID || 'GENunSHWLBXm59mBSgPzQ8metBEp9YDfdqwFr91Av1UM';

// RPC fallback: Aerodrome NonfungiblePositionManager on Base
const AERODROME_POSITION_MANAGER = '0x827922686190790b37229fd06084350e7448a872';
const POS_MANAGER_ABI = [
  "function balanceOf(address owner) view returns (uint256)",
  "function tokenOfOwnerByIndex(address owner, uint256 index) view returns (uint256)",
  "function positions(uint256 tokenId) view returns (uint96 nonce, address operator, address token0, address token1, int24 tickSpacing, int24 tickLower, int24 tickUpper, uint128 liquidity, uint256 feeGrowthInside0LastX128, uint256 feeGrowthInside1LastX128, uint128 tokensOwed0, uint128 tokensOwed1)"
];

// GraphQL query for user LP positions
const USER_POSITIONS_QUERY = `
  query GetUserPositions($owner: String!) {
    positions(
      where: { owner: $owner, liquidity_gt: "0" }
      first: 100
      orderBy: depositedToken0
      orderDirection: desc
    ) {
      id
      liquidity
      depositedToken0
      depositedToken1
      withdrawnToken0
      withdrawnToken1
      pool {
        id
        token0 {
          symbol
          decimals
        }
        token1 {
          symbol
          decimals
        }
      }
      token0 {
        symbol
        decimals
      }
      token1 {
        symbol
        decimals
      }
    }
  }
`;

export class AerodromeAdapter implements IProtocolAdapter {
  protocolName = 'Aerodrome Finance';
  private provider = new ethers.JsonRpcProvider(process.env.BASE_RPC_URL || 'https://base.llamarpc.com');

  async getUserPositions(walletAddress: string): Promise<ProtocolPosition[]> {
    // --- Subgraph First ---
    try {
      const data = await querySubgraph(
        AERODROME_SUBGRAPH_ID,
        USER_POSITIONS_QUERY,
        { owner: walletAddress.toLowerCase() }
      );

      const subgraphPositions: any[] = data?.positions || [];
      console.log(`[AerodromeAdapter] Subgraph returned ${subgraphPositions.length} positions for ${walletAddress}`);

      if (subgraphPositions.length > 0) {
        return subgraphPositions.map((pos: any) => {
          const deposited0 = parseFloat(pos.depositedToken0) - parseFloat(pos.withdrawnToken0);
          const deposited1 = parseFloat(pos.depositedToken1) - parseFloat(pos.withdrawnToken1);
          const symbol0 = pos.token0?.symbol || pos.pool?.token0?.symbol || 'Token0';
          const symbol1 = pos.token1?.symbol || pos.pool?.token1?.symbol || 'Token1';

          // Use deposited amount as placeholder value (real USD price would come from a price oracle)
          const valueUsd = deposited0 + deposited1; // naive fallback; improve with price feed

          return {
            protocolName: this.protocolName,
            type: 'Liquidity' as const,
            valueUsd,
            assets: [
              { symbol: symbol0, amount: deposited0.toFixed(6), valueUsd: deposited0 },
              { symbol: symbol1, amount: deposited1.toFixed(6), valueUsd: deposited1 },
            ],
            riskIndicators: [{ label: 'Impermanent Loss Risk', value: 'Medium', level: 'warning' }],
            metadata: {
              positionId: pos.id,
              poolId: pos.pool?.id,
              liquidity: pos.liquidity,
            }
          };
        });
      }

      console.log(`[AerodromeAdapter] No active positions found in subgraph for ${walletAddress}`);
      return [];
    } catch (subgraphError: any) {
      console.warn(`[AerodromeAdapter] Subgraph failed, falling back to RPC: ${subgraphError.message}`);
    }

    // --- RPC Fallback ---
    try {
      const contract = new ethers.Contract(AERODROME_POSITION_MANAGER, POS_MANAGER_ABI, this.provider);
      const balance = await contract.balanceOf(walletAddress);
      const positions: ProtocolPosition[] = [];

      const indices = Array.from({ length: Number(balance) }, (_, i) => i);
      const positionData = await Promise.all(indices.map(async (i) => {
        try {
          const tokenId = await contract.tokenOfOwnerByIndex(walletAddress, i);
          const pos = await contract.positions(tokenId);
          if (pos.liquidity > 0n) {
            return {
              protocolName: this.protocolName,
              type: 'Liquidity' as const,
              valueUsd: 0,
              assets: [
                { symbol: 'AERO-LP-Token0', amount: '?', valueUsd: 0 },
                { symbol: 'AERO-LP-Token1', amount: '?', valueUsd: 0 }
              ]
            };
          }
        } catch { return null; }
        return null;
      }));

      positionData.forEach(p => { if (p) positions.push(p); });
      console.log(`[AerodromeAdapter] RPC fallback returned ${positions.length} positions`);
      return positions;
    } catch (rpcError: any) {
      console.error(`[AerodromeAdapter] RPC fallback also failed: ${rpcError.message}`);
      return [];
    }
  }
}
