# 트랜잭션 링크 표

이 문서는 `scripts/tx-links.ts`가 `scripts/e2e.ts`의 실행 기록으로 만든 생성물이다. 직접 고치지 않는다.

| 항목 | 값 |
|---|---|
| 클러스터 | 로컬 검증자(localnet). 탐색기 링크는 같은 PC에서 검증자가 떠 있을 때만 열린다 |
| 프로그램 | `AZqaZWK4qHdZume7GsxDLTVqXMCr2VbCqyPJoa2Tjfen` |
| 풀 | [14959888160639952094](https://explorer.solana.com/address/4jaZq2phXZVN3xqxaBrT3Ke8gwUA5NrGLmvTRw6cM6HF?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 실행 시각(UTC) | 2026-12-07T19:42:33.241Z |
| 트랜잭션 | 50건(성공 40건, 거절 10건) |
| 세션 생성 시간 | 0.9초(트랜잭션 9건) |
| 세션 하나의 비용 | 0.040805 SOL(수수료와 계정 임대료, 릴레이어 부담) |
| 항차 1건 흐름의 비용 | 0.046269 SOL(세션 생성과 거절 시연 포함) |
| 세션 완주 비용 | 0.122137 SOL(항차 전부 제출·검증·정산, 청구 2회, 미승인 지갑 승인까지) |

<p>표 1. 실행 개요</p>

## 1. 단계별 트랜잭션

거절된 트랜잭션도 사전 시뮬레이션 없이 보내 서명이 체인에 남는다. 수수료 단위는 lamports, 연산량 단위는 CU다.

| # | 단계 | 명령 | 결과 | 오류 사유 | 수수료 | 연산량 | 탐색기 |
|---|---|---|---|---|---|---|---|
| 1 | 세션 생성 | `create_pool` | 성공 |  | 10,000 | 108,402 | [5RAStb57…DHsj](https://explorer.solana.com/tx/5RAStb57ewWKrCovGQNiDVdmbpyeRtwb1ij6yq6Zn1a1yzpFYebq3gJ3HTC75okSo1xMDpFB2AiS35y9cgeDHsj?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 2 | 세션 생성 | `mint_to` | 성공 |  | 10,000 | 62,930 | [5AnRKkSv…JsNQ](https://explorer.solana.com/tx/5AnRKkSviqnamN4frspqDE2vb44JiKtBLrLhms9BXT1fkKYLf1U8G37yBRE8pBBE1Bopz1ZWTaEBxkRAeR5RJsNQ?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 3 | 세션 생성 | `register_vessel` | 성공 |  | 10,000 | 48,003 | [4tRJvGCY…bobb](https://explorer.solana.com/tx/4tRJvGCYtZuj9peKkFMXqPgJdUdDh1xJNMgLgATzuKMRLiDhVUC3v4qXLqxtJDMKKpMB6LphKsUY2d4Rnxaibobb?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 4 | 세션 생성 | `register_vessel` | 성공 |  | 10,000 | 48,003 | [4onqRGx3…t5VU](https://explorer.solana.com/tx/4onqRGx3KkX8uqfCFJZDH8gS9WK1KJq9UgYfn3avrFwCPkjYe6bRCngqyCDaVhbKFoJDL9ZwSHPSWVrEaMLkt5VU?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 5 | 세션 생성 | `register_vessel` | 성공 |  | 10,000 | 48,003 | [2neyDiT2…B3CY](https://explorer.solana.com/tx/2neyDiT2Zbxh11XwcaV7z5HWezxFFA74K5b5JprWT1kszvAQRngEN5r7Dns2Wn4kL5QsVvFUKakZHXZwUJm6B3CY?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 6 | 세션 생성 | `approve_investor` | 성공 |  | 10,000 | 61,721 | [4TmSqnCB…1vWG](https://explorer.solana.com/tx/4TmSqnCBCbjbjbE45peSJW8mKvMGNRUtiquiC5tN94qfFKeFZpUQmKDDbXu7rVSNtYqSgb6YPvWTZVBWrvhc1vWG?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 7 | 세션 생성 | `approve_investor` | 성공 |  | 10,000 | 49,724 | [b9yEfYUh…myt6](https://explorer.solana.com/tx/b9yEfYUhLiAsMC92Kr5QaL5yomi4fmHkNJUTrGdBdwtSopxozRQjcBhPrWWvFfdFDQiDzK3vrTxexKHUKhUmyt6?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 8 | 세션 생성 | `subscribe` | 성공 |  | 15,000 | 106,728 | [2ZitAo14…5Gr7](https://explorer.solana.com/tx/2ZitAo149dhnyyNTfS8PMW4FiQW59UdT4uMRmeCaJnCUUjGCwZsGxGqjrCjsN46LyB2CjL1D7uYS3DStSR4W5Gr7?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 9 | 세션 생성 | `subscribe` | 성공 |  | 15,000 | 120,290 | [zf5QMcYz…g6ry](https://explorer.solana.com/tx/zf5QMcYzFaoqR3sapa6A3md9RKYPtvFt7JDGjLpM8xBxmKF7XrKzF5MophTgn5TYG8K9bnDBaty62Uf1Cwxg6ry?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 10 | 청약 | `subscribe` | 성공 |  | 15,000 | 58,722 | [2RkALiM7…Z3nL](https://explorer.solana.com/tx/2RkALiM78tdU92j5oqXB94SQmuShaPzTJ6TLMw3V4c6HqV7LzvXEeZ2SCxmGCm2cEedj1JkYhmBiHJggmZRRZ3nL?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 11 | 한도 초과 청약 | `subscribe` | 거절 | 1인 한도 30,000,000원 초과 (InvestorCapExceeded, 6003) | 15,000 | 35,671 | [2VTfMsgo…eNEq](https://explorer.solana.com/tx/2VTfMsgoMpT8stcy87pTHkoyhaG3vo991evV7rXFLRohe1NV9FqRPCw9eBKFtAqP2mkHwxXxC4ScNhfYuv1YeNEq?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 12 | 풀 활성화 | `activate_pool` | 성공 |  | 10,000 | 27,339 | [FUPCNW5E…X2x9](https://explorer.solana.com/tx/FUPCNW5EKZUMQEDAW8wbnYR37DgFUR6XxoP4EtkpBXAQdqPbqaTBJe5Tvxt4h9xmeQeJSHhJvM1A8UebYieX2x9?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 13 | 순서가 어긋난 운항보고 제출 | `submit_voyage` | 거절 | 항차 번호가 다음 순번이 아님(앞 항차를 먼저 제출해야 함) (InvalidVoyageNumber, 6020) | 10,000 | 36,799 | [4AdCCkQ7…W878](https://explorer.solana.com/tx/4AdCCkQ7dVucKg6LmrR9rSQR193678EP9ihQeJ8m9mV9u9fAkQVgQtgxp28nBVraNbvSNr47N1cBqaCVbadfW878?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 14 | 운항보고 제출 | `submit_voyage` | 성공 |  | 10,000 | 58,747 | [5N3qV1o4…HCP2](https://explorer.solana.com/tx/5N3qV1o4d5SWYgRc2bsw2Uzqcud6mmhFvJjBx7Px6togE3oGAedn5KCWs3zxDu9rQ1QLQBWkXjQoA1pdcn2BHCP2?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 15 | 미검증 항차 정산 | `settle_voyage` | 거절 | 검증되지 않은 항차 (VoyageNotVerified, 6008) | 10,000 | 62,205 | [2HRyFbQG…oXE2](https://explorer.solana.com/tx/2HRyFbQGEAUu9sK61m4iVK6qU3qm8WATP6utJTRVpXVXdXKLTjsSrXCJzNRuzGD4nr5dmkQqv296vs4EMSjcoXE2?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 16 | 검증 승인 | `verify_voyage` | 성공 |  | 10,000 | 48,381 | [xMiz8Jk9…rd2P](https://explorer.solana.com/tx/xMiz8Jk9BLie6fEAMBKTLvFm42PdEsmPAArRWK9E4TThxM7QpfgdikgunNsDusVTtvWTUh24RYHRgWupMrord2P?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 17 | 정산 | `settle_voyage` | 성공 |  | 10,000 | 114,588 | [5kqnYcYA…uBhb](https://explorer.solana.com/tx/5kqnYcYAXM5bQ9KaKeH3p7iYvEuK25Y9JFkKNvq4nGtbccXkGUfAGsmk95bmM72DxvJcjP71mS2fHZW8bQGcuBhb?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 18 | 분배금 청구 | `claim` | 성공 |  | 10,000 | 33,133 | [2ZK4R4dd…CvWE](https://explorer.solana.com/tx/2ZK4R4dd3r1Pb2q6xq7BuyfKZHyE9r7rTaAKMrwXZbebY7gAdzCbBqxEwFi6MvmfxZeYUhrrgfbADjkYVMJjCvWE?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 19 | 청구액 없는 청구 | `claim` | 거절 | 청구할 분배금이 없음 (NothingToClaim, 6010) | 10,000 | 24,241 | [5R9aV1vQ…w68R](https://explorer.solana.com/tx/5R9aV1vQXd9h4REVrmN8UY76XQkg2RxFUeo2q7jvbvfJ4rfQhbqMg2HvwtpwfDdM47ejF7zGSus84d32ATJAw68R?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 20 | 적격자 간 이전 | `transfer_units` | 성공 |  | 15,000 | 60,102 | [2YuXkqP2…M9L7](https://explorer.solana.com/tx/2YuXkqP2Yk9c7mkHGp6SCfW6UxNPMxoWPPJ9VjByRxETd2p6zTk92H3ci7P6rM6TgNX9xNuCqCnwNfJnd1mYM9L7?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 21 | 받는 쪽 한도 초과 이전 | `transfer_units` | 거절 | 받는 지갑의 1인 한도 30,000,000원 초과 (InvestorCapExceeded, 6003) | 15,000 | 37,939 | [5FDyPau5…476R](https://explorer.solana.com/tx/5FDyPau5oPaYQL2dZyLJePMVAX173fSnEY3h3Z8N4qDCzqqv6iKnJKDqjDdypv5JSfuXVVkD3EgPMc66qPHq476R?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 22 | 미적격 지갑 이전 | `transfer_units` | 거절 | 받는 지갑이 적격 투자자가 아님 (NotEligible, 6002) | 15,000 | 33,352 | [3pz1jWP9…9UD1](https://explorer.solana.com/tx/3pz1jWP9xvJCKSUiSsvn2k6FCtvNd3oVHMkuRsqTfh1VhTXLiUw3qcGzCp2oYfXZChVB6H5MDm5CQN14NrKd9UD1?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 23 | 승인된 적 없는 지갑 이전 | `transfer_units` | 거절 | 적격 승인을 받지 않은 지갑 (AccountNotInitialized, 3012) | 15,000 | 12,885 | [2TYQV1qb…71z3](https://explorer.solana.com/tx/2TYQV1qbNucZWbqZLCdm3BzVqRNWVSNzGjzUzjEQ9RbtQMqNQiscNcB5bTsauQNYBXUY3Bgak5BxmJ8y4Rpe71z3?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 24 | 자기 자신에게 이전 | `transfer_units` | 거절 | 보내는 지갑과 받는 지갑이 같음 (SelfTransfer, 6030) | 15,000 | 37,891 | [3z5oQGrz…GJVd](https://explorer.solana.com/tx/3z5oQGrzCyDzrtLe84xX1oE2GViTYRGfj1AnqwBvPondmRn5Q6kwnVNe3D3D9GPAF2qS7vcaNKA9GSiTFcpkGJVd?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 25 | 적격 해제 | `approve_investor` | 성공 |  | 10,000 | 44,058 | [Kdn8DZNh…ZWkY](https://explorer.solana.com/tx/Kdn8DZNhntJM5z53SE71zYH4iQFbgdpHXbnSZkBtV3PmKhSggwF4mJww9paPMSLHxEWhQZyKpnvHafUY2qNZWkY?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 26 | 적격 해제된 지갑 이전 | `transfer_units` | 거절 | 받는 지갑이 적격 투자자가 아님 (NotEligible, 6002) | 15,000 | 37,852 | [4jjoW33g…Dawu](https://explorer.solana.com/tx/4jjoW33gjs87d46ih2kQnpwMYJHMn7xQ8btWzjwcNTdRaByQq1rkD14Hv4fsY4tisafxGv8ZG1wp4au7HJpQDawu?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 27 | 적격 승인 | `approve_investor` | 성공 |  | 10,000 | 44,057 | [j8YcGZd5…ZFdP](https://explorer.solana.com/tx/j8YcGZd5LBu4vXS9yBxESSrzov6XQo2f8u9u7FF3pxENEKjS7eeNi8UALfRNU4nW38YneHo8WXmYDywLcj6ZFdP?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 28 | 지갑 직접 전송 | `transfer_checked` | 거절 | 동결된 계정에서는 직접 이전할 수 없음 (AccountFrozen, 17) | 10,000 | 10,584 | [5XHNsBgM…Z6M5](https://explorer.solana.com/tx/5XHNsBgMCvboVwDnqHDyfbrZFgJQX3pLKHJh5iWzW4df2Vvx1icuMMYgpQ8npEf9f587bvuuGPTjVWCYXCr7Z6M5?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 29 | 총량 대사(일치) | `reconcile_supply` | 성공 |  | 10,000 | 15,031 | [3KkQAPz6…o2qC](https://explorer.solana.com/tx/3KkQAPz6sxpQuCPcjWyxKzmiZidwCVTNDu7oFHCe7WCkbKA8kiPg8rJWVUR8LKwQ5zTwb27x2a8gGvdsgMUxo2qC?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 30 | 총량 대사(불일치) | `reconcile_supply` | 성공 |  | 10,000 | 15,030 | [2fjq7hdL…uyrc](https://explorer.solana.com/tx/2fjq7hdLvmfY6UiRfgSrmGQeZSGPiWqjGJujBcRZrsPyy6XcAKxyrs1qCtpx2SdK8ZmrATmCSWEc4Gfzpjcpuyrc?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 31 | 9900014-2 운항보고 제출 | `submit_voyage` | 성공 |  | 10,000 | 48,685 | [5W4CxoUx…rwbr](https://explorer.solana.com/tx/5W4CxoUx4HCcEQX6ySnJxffCfG2vrh1YPzGpnUWd1bwmeCMWFD3GsHSGwzTUGa5p4sSLveL3LFf2Xt8u1svMrwbr?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 32 | 9900014-2 검증 승인 | `verify_voyage` | 성공 |  | 10,000 | 43,081 | [2rwgLKuY…Yvcr](https://explorer.solana.com/tx/2rwgLKuYU74sA9NW9oJmv53N47NU1Kf6qgr19QDnbumn4Xs8J3xVrsTZ6Gu4JugwnNEpjw4xxP6hFMehqshbYvcr?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 33 | 9900014-2 정산 | `settle_voyage` | 성공 |  | 10,000 | 111,101 | [qLz4QAhB…nuSi](https://explorer.solana.com/tx/qLz4QAhBpo9rCexdfqyCNv1EWfJVfgkToWqfydnkivRb5CuTZpfYNkXwnpPA3f5PJbYCtqmrEX2pP9Sgy5onuSi?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 34 | 9900026-1 운항보고 제출 | `submit_voyage` | 성공 |  | 10,000 | 44,960 | [123wPeZc…LkPn](https://explorer.solana.com/tx/123wPeZc6Hbqbv5nSiYpgcHSMgwk3fSVeCkm3RetM5eC4wHQE43quT6GXTTrngHefsN9faXrEdZPVbmUbaMLkPn?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 35 | 9900026-1 검증 승인 | `verify_voyage` | 성공 |  | 10,000 | 39,626 | [aPBPM34F…DU35](https://explorer.solana.com/tx/aPBPM34F8RSSRdDYU2Gdh6QRiVQ5fgri3ai9asrWdadjbfPaCSDr4gC5eNMy7C6SY6KWjXcXY4Vi9BP8aLuDU35?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 36 | 9900026-1 정산 | `settle_voyage` | 성공 |  | 10,000 | 108,612 | [DcMUdGjd…p3mF](https://explorer.solana.com/tx/DcMUdGjdaRoamiaXyVfSap5sZ4naRCJEiqx4wM8mPfd4S3ymcAsiE5EnvaD7Ybso5bU2Nw4nQmSrQpXv2xup3mF?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 37 | 9900026-2 운항보고 제출 | `submit_voyage` | 성공 |  | 10,000 | 48,053 | [4u3tvwFP…RTB5](https://explorer.solana.com/tx/4u3tvwFPYJzY5Z4i9wVGAgAr5EznTSuNaxbhhxFVEwzGoyjQD5FFoRtoThYyJA8R8U564syuNjW4QuipdUseRTB5?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 38 | 9900026-2 검증 승인 | `verify_voyage` | 성공 |  | 10,000 | 42,394 | [3X6FhFhn…wxXW](https://explorer.solana.com/tx/3X6FhFhnGxpvvmx8wjLkqoMiv3G7RioZ9UbwkfK9wJBJn6rLuJ6poVVxLpVLATdHJD6Y9J4kyPYjQ5StKEwpwxXW?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 39 | 9900026-2 정산 | `settle_voyage` | 성공 |  | 10,000 | 110,603 | [sR9GnTuS…85GA](https://explorer.solana.com/tx/sR9GnTuSZaumCQoUdafVentZkqtmiR32UiSJu6uiVAJc8UJzVNNtnaWd6y74bhRyYrxaMvPBBAc1NkNrL2J85GA?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 40 | 9900026-3 운항보고 제출 | `submit_voyage` | 성공 |  | 10,000 | 50,187 | [55uihtTx…aBG8](https://explorer.solana.com/tx/55uihtTxDnPepT2yXwLt3DUaz5xdae3fyj8wmxvC16BL5Gcs3wXiEhyVU1sSF1Rivgwu1iRRwbrYoDmTuQUaBG8?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 41 | 9900026-3 검증 승인 | `verify_voyage` | 성공 |  | 10,000 | 43,373 | [3vsn3y1h…kHGV](https://explorer.solana.com/tx/3vsn3y1hWkm3tYcMPu5sQSs1Q5uVr2CbQjhukrY9Wr7TztJN5mG8VBZUmNBnfvXNFQwsY2yJ5k4F8yqVBWpYkHGV?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 42 | 9900026-3 정산 | `settle_voyage` | 성공 |  | 10,000 | 74,678 | [2NRFjbkg…wH4p](https://explorer.solana.com/tx/2NRFjbkgePnXe5B7RzPoSesH2TLivgA2npEnst7zjWo3bggzEDCJ7W2PnMyf4h76Rqn8dPyyRjojBT5w4sd1wH4p?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 43 | 9900038-1 운항보고 제출 | `submit_voyage` | 성공 |  | 10,000 | 53,331 | [2iG7mmR8…TfBH](https://explorer.solana.com/tx/2iG7mmR8SX5WQzQihwDG6c2hxa5t31YePiWhqQNQ6e7ERjQkWDHSGXg9C6yyjQmjbnjAGRgM1vPJZZYxLBuETfBH?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 44 | 9900038-1 검증 승인 | `verify_voyage` | 성공 |  | 10,000 | 47,576 | [26HY6YvQ…m1Xv](https://explorer.solana.com/tx/26HY6YvQPfqmMBn2fBg5tjmfDk7MZLbLzJLfF1FNRFe82gxkTFjH2svWFQNu8CvPpjq6mBwAx76bjEqt61E9m1Xv?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 45 | 9900038-1 정산 | `settle_voyage` | 성공 |  | 10,000 | 114,090 | [2MY4CHU1…irRA](https://explorer.solana.com/tx/2MY4CHU1oacF5V9UyZq6d7eaK1DApXhhuUuEd26Gj7o1AyLZVSucMf7Srg4yK3YMp4Lm5mR2jNnShuAVe7gXirRA?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 46 | 9900038-2 운항보고 제출 | `submit_voyage` | 성공 |  | 10,000 | 51,101 | [3CLH74yn…eMK4](https://explorer.solana.com/tx/3CLH74ynt8n5NxfXNjno8LFC5f4Pi8QDPiHxkUUqAyhZWawCUeBAz7APAjAeGsoN7qAD39oVVhXdcC88Nu5feMK4?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 47 | 9900038-2 검증 승인 | `verify_voyage` | 성공 |  | 10,000 | 43,818 | [2tgHHTT5…bkkF](https://explorer.solana.com/tx/2tgHHTT5gS1VS8SySAqSrByqoVXz8VpfmWgv8hAf7SEu5Jdvm7RXFfph2pxcJzGUQ31gKp2GtGd9UYs8Dg1sbkkF?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 48 | 9900038-2 정산 | `settle_voyage` | 성공 |  | 10,000 | 111,599 | [2WTKwkA9…vU5z](https://explorer.solana.com/tx/2WTKwkA9Ls7vASMWWH2bKXoFGJ4JwMyAaGMFnz3nV5pXGgYwqxVVWdkFmHLiQQQzX6trK61VAyRCSmoE83devU5z?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 49 | 미승인 지갑 적격 승인 | `approve_investor` | 성공 |  | 10,000 | 79,721 | [58iVtWC4…i6cv](https://explorer.solana.com/tx/58iVtWC4BTaZNE9hVGNE9hegBnXfAYv1FWLaeLax1qe7LqTkJkFY8cixbRyRPq91rHSWCeLmBufs2hdhkpPni6cv?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 50 | 분배금 청구(2차) | `claim` | 성공 |  | 10,000 | 33,133 | [59Ch6SJP…zs7E](https://explorer.solana.com/tx/59Ch6SJPgepiPQRanPEquVQJp5iNgDF2o7e5mQPAFtnxXTcEPTjjxWLV5rdp2hf8nzj6Ti1yCZtbgLzEoFEazs7E?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |

<p>표 2. 단계별 트랜잭션</p>

## 2. 항차 1건의 산정·정산 비용

대상은 IMO 9900014의 1항차이며 지급액은 19,787,637원이다.

| 명령 | 수수료(lamports) | 연산량(CU) | 탐색기 |
|---|---|---|---|
| `verify_voyage`(절감량 산정) | 10,000 | 48,381 | [링크](https://explorer.solana.com/tx/xMiz8Jk9BLie6fEAMBKTLvFm42PdEsmPAArRWK9E4TThxM7QpfgdikgunNsDusVTtvWTUh24RYHRgWupMrord2P?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| `settle_voyage`(분배) | 10,000 | 114,588 | [링크](https://explorer.solana.com/tx/5kqnYcYAXM5bQ9KaKeH3p7iYvEuK25Y9JFkKNvq4nGtbccXkGUfAGsmk95bmM72DxvJcjP71mS2fHZW8bQGcuBhb?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 합계 | 20,000 (0.000020 SOL) | 162,969 | |

<p>표 3. 산정과 정산의 수수료 합</p>

운항보고 제출(`submit_voyage`)은 수수료 10,000 lamports, 연산량 58,747 CU이고 항차 계정의 임대료가 따로 든다.
