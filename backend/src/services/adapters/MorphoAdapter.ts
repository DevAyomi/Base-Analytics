import { ethers } from 'ethers';
import { IProtocolAdapter, ProtocolPosition } from './IProtocolAdapter';
import { querySubgraph } from '../subgraphClient';

// Morpho Blue Subgraph ID provided by user
const MORPHO_SUBGRAPH_ID = process.env.MORPHO_SUBGRAPH_ID || '71ZTy1veF9twER9CLMnPWeLQ7GZcwKsjmygejrgKirqs';

// GraphQL query for Morpho Blue (Messari Lending Schema)
const USER_POSITIONS_QUERY = `
  query GetUserPositions($user: String!) {
    account(id: $user) {
      positions {
        side
        balance
        market {
          id
          inputToken {
            symbol
            decimals
          }
        }
      }
    }
  }
`;

// Morpho Blue Contract on Base (for fallback)
const MORPHO_BLUE = '0xbbbbbbbbbb9cc5e90e3b3af64bdaf62c37eeffcb';
const MORPHO_ABI = [
  "function position(bytes32 id, address user) view returns (uint256 supplyShares, uint128 borrowShares, uint128 collateral)"
];

export class MorphoAdapter implements IProtocolAdapter {
  protocolName = 'Morpho';
  private provider = new ethers.JsonRpcProvider(process.env.BASE_RPC_URL || 'https://mainnet.base.org');

  async getUserPositions(walletAddress: string): Promise<ProtocolPosition[]> {
    // --- Subgraph First ---
    try {
      const data = await querySubgraph(
        MORPHO_SUBGRAPH_ID,
        USER_POSITIONS_QUERY,
        { user: walletAddress.toLowerCase() }
      );

      const account = data?.account;
      const subgraphPositions: any[] = account?.positions || [];
      console.log(`[MorphoAdapter] Subgraph returned ${subgraphPositions.length} positions for ${walletAddress}`);

      if (subgraphPositions.length > 0) {
        return subgraphPositions.map((pos: any) => {
          const side = pos.side; // LENDER or BORROWER
          const inputToken = pos.market?.inputToken;
          const decimals = inputToken?.decimals || 18;
          const balance = parseFloat(pos.balance) / Math.pow(10, decimals);
          
          return {
            protocolName: this.protocolName,
            type: side === 'LENDER' ? 'Lending' : 'Borrowing',
            valueUsd: side === 'BORROWER' ? -balance : balance, 
            assets: [{ 
              symbol: inputToken?.symbol || 'Unknown', 
              amount: balance.toFixed(6), 
              valueUsd: balance 
            }],
            riskIndicators: [{ label: 'Market ID', value: pos.market?.id.substring(0, 8) + '...', level: 'safe' }]
          };
        });
      }

      console.log(`[MorphoAdapter] No active Morpho positions in subgraph for ${walletAddress}`);
    } catch (subgraphError: any) {
      console.warn(`[MorphoAdapter] Subgraph failed: ${subgraphError.message}`);
    }

    return [];
  }
}
