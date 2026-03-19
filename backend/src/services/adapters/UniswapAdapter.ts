import { ethers } from 'ethers';
import { IProtocolAdapter, ProtocolPosition } from './IProtocolAdapter';
import { querySubgraph } from '../subgraphClient';

// Uniswap V3 Base Subgraph ID provided by user
const UNISWAP_V3_SUBGRAPH_ID = process.env.UNISWAP_V3_SUBGRAPH_ID || 'FUbEPQw1oMghy39fwWBFY5fE6MXPXZQtjncQy2cXdrNS';

// GraphQL query for Uniswap V3 positions
const USER_POSITIONS_QUERY = `
  query GetUserPositions($owner: String!) {
    positions(
      where: { owner: $owner, liquidity_gt: "0" }
      first: 100
    ) {
      id
      liquidity
      token0 {
        symbol
        decimals
      }
      token1 {
        symbol
        decimals
      }
      depositedToken0
      depositedToken1
    }
  }
`;

// Uniswap V3 Position Manager on Base (for fallback)
const UNISWAP_V3_POSITION_MANAGER = '0x03a520b32c04bf3beef7beb72e919cf822ed34f1';
const POS_MANAGER_ABI = [
  "function balanceOf(address owner) view returns (uint256)",
  "function tokenOfOwnerByIndex(address owner, uint256 index) view returns (uint256)",
  "function positions(uint256 tokenId) view returns (uint96 nonce, address operator, address token0, address token1, uint24 fee, int24 tickLower, int24 tickUpper, uint128 liquidity, uint256 feeGrowthInside0LastX128, uint256 feeGrowthInside1LastX128, uint128 tokensOwed0, uint128 tokensOwed1)"
];

export class UniswapAdapter implements IProtocolAdapter {
  protocolName = 'Uniswap V3';
  private provider = new ethers.JsonRpcProvider(process.env.BASE_RPC_URL || 'https://mainnet.base.org');

  async getUserPositions(walletAddress: string): Promise<ProtocolPosition[]> {
    // --- Subgraph First ---
    try {
      const data = await querySubgraph(
        UNISWAP_V3_SUBGRAPH_ID,
        USER_POSITIONS_QUERY,
        { owner: walletAddress.toLowerCase() }
      );

      const subgraphPositions: any[] = data?.positions || [];
      console.log(`[UniswapAdapter] Subgraph returned ${subgraphPositions.length} positions for ${walletAddress}`);

      if (subgraphPositions.length > 0) {
        return subgraphPositions.map((pos: any) => {
          const amount0 = parseFloat(pos.depositedToken0 || '0');
          const amount1 = parseFloat(pos.depositedToken1 || '0');
          const totalValueUsd = amount0 + amount1; // Naive fallback for USD

          return {
            protocolName: this.protocolName,
            type: 'Liquidity' as const,
            valueUsd: totalValueUsd,
            assets: [
              { symbol: pos.token0?.symbol || 'Token0', amount: amount0.toFixed(6), valueUsd: amount0 },
              { symbol: pos.token1?.symbol || 'Token1', amount: amount1.toFixed(6), valueUsd: amount1 },
            ],
            riskIndicators: [{ label: 'Liquidity', value: pos.liquidity, level: 'safe' }],
            metadata: {
              positionId: pos.id,
            }
          };
        });
      }
    } catch (subgraphError: any) {
      console.warn(`[UniswapAdapter] Subgraph failed, falling back to RPC: ${subgraphError.message}`);
    }

    // --- RPC Fallback (Simplified) ---
    try {
      const contract = new ethers.Contract(UNISWAP_V3_POSITION_MANAGER, POS_MANAGER_ABI, this.provider);
      const balance = await contract.balanceOf(walletAddress);
      if (balance === 0n) return [];

      const positions: ProtocolPosition[] = [];
      // Just return a generic position if they have a balance to indicate activity
      positions.push({
        protocolName: this.protocolName,
        type: 'Liquidity',
        valueUsd: 0,
        assets: [{ symbol: 'UNI-V3-LP', amount: balance.toString(), valueUsd: 0 }],
        riskIndicators: [{ label: 'Status', value: 'Active NFT Positions', level: 'safe' }]
      });
      return positions;
    } catch (rpcError: any) {
      console.error(`[UniswapAdapter] RPC fallback also failed: ${rpcError.message}`);
      return [];
    }
  }
}
