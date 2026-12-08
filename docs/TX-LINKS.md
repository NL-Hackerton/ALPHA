# 트랜잭션 링크 표

이 문서는 `scripts/tx-links.ts`가 `scripts/e2e.ts`의 실행 기록으로 만든 생성물이다. 직접 고치지 않는다.

| 항목 | 값 |
|---|---|
| 클러스터 | Solana devnet |
| 프로그램 | `AZqaZWK4qHdZume7GsxDLTVqXMCr2VbCqyPJoa2Tjfen` |
| 풀 | [13102817048051471834](https://explorer.solana.com/address/HqZGuVyAUZcoakT8RRojJ5srbefUdRQxymsQjfgPzpH9?cluster=devnet) |
| 실행 시각(UTC) | 2026-12-08T04:26:21.213Z |
| 트랜잭션 | 51건(성공 40건, 거절 11건) |
| 세션 생성 시간 | 9.3초(트랜잭션 9건) |
| 세션 하나의 비용 | 0.015156 SOL(수수료와 계정 임대료, 릴레이어 부담) |
| 항차 1건 흐름의 비용 | 0.017327 SOL(세션 생성과 거절 시연 포함) |
| 세션 완주 비용 | 0.030404 SOL(항차 전부 제출·검증·정산, 청구 2회, 미승인 지갑 승인까지) |

<p>표 1. 실행 개요</p>

## 1. 단계별 트랜잭션

거절된 트랜잭션도 사전 시뮬레이션 없이 보내 서명이 체인에 남는다. 수수료 단위는 lamports, 연산량 단위는 CU다.

| # | 단계 | 명령 | 결과 | 오류 사유 | 수수료 | 연산량 | 탐색기 |
|---|---|---|---|---|---|---|---|
| 1 | 세션 생성 | `create_pool` | 성공 |  | 10,000 | 93,052 | [5uHsPH6K…Tn5R](https://explorer.solana.com/tx/5uHsPH6KqFRrzn4p2JVBQr9mVnwhkPpoFbzdVJgbXFHjEHuvprFrJyF8Yxa8xsdSUaXnEsEVtf8ndKS9jh9BTn5R?cluster=devnet) |
| 2 | 세션 생성 | `mint_to` | 성공 |  | 10,000 | 40,989 | [3TWLZmJL…UKxE](https://explorer.solana.com/tx/3TWLZmJLRSgRTQ1Us6W51Gw4vVkH3Lq7Cxu5WQFVivvSnF5mKxLkwtDDKJjZGZJJ6YGpXTpG1fz5CvsMPExKUKxE?cluster=devnet) |
| 3 | 세션 생성 | `register_vessel` | 성공 |  | 10,000 | 48,953 | [3o4zDqko…mTkK](https://explorer.solana.com/tx/3o4zDqkoPRYBthWFbaSZhDCzPVnAwJTHWyVAJkTcysizcEafW9M2eeiV2fBgSFfi5e1Z6MTptkuBLHSj6rS6mTkK?cluster=devnet) |
| 4 | 세션 생성 | `register_vessel` | 성공 |  | 10,000 | 48,953 | [5w5Lt1kj…6QjW](https://explorer.solana.com/tx/5w5Lt1kj2F7Lczvt3bCTuPqmwcBHUWayxSBh5io7LUckixNrxVsjh29QStiRmSHWvqk6MQD1zaisCvZC7a9s6QjW?cluster=devnet) |
| 5 | 세션 생성 | `register_vessel` | 성공 |  | 10,000 | 50,453 | [5YvDDeYp…FH4e](https://explorer.solana.com/tx/5YvDDeYpbgX4u8dDQn4q2aL4ckBUCz2f2dcoV2BEfPTvs58A8fqXSBJ5yCpvgUwksVnfCdcmRr6XqvnVvLtTFH4e?cluster=devnet) |
| 6 | 세션 생성 | `approve_investor` | 성공 |  | 10,000 | 51,501 | [34ykWFND…CXyK](https://explorer.solana.com/tx/34ykWFNDwPXZEqM9ecbqzToWNAe13BwHvAkAbX1K4A8TyUhQ66k7Fe9fySBdeYGrJ2yZmZrmfK4ofEdjQzb6CXyK?cluster=devnet) |
| 7 | 세션 생성 | `approve_investor` | 성공 |  | 10,000 | 62,004 | [2nh5tViV…Gp2t](https://explorer.solana.com/tx/2nh5tViVrPvPy9qRrA8rLfZucJLBPDJjv1CTciDbCbURpeNMJNSChAXJWyV9M8xQrvej3vBqX14UzK3HgCyfGp2t?cluster=devnet) |
| 8 | 세션 생성 | `subscribe` | 성공 |  | 15,000 | 98,865 | [4CpjHTcu…6Qhx](https://explorer.solana.com/tx/4CpjHTcux5TBoZGrAu19TQpAF5bfEZ1aUr4d12aMKTBi3sB8Hixv3XuWaRDpVZ2Ej5nFs7Fv6rjzJmZzKPFy6Qhx?cluster=devnet) |
| 9 | 세션 생성 | `subscribe` | 성공 |  | 15,000 | 97,491 | [WiWzjto6…ky4e](https://explorer.solana.com/tx/WiWzjto63351zZtb6mxkTW5xboUrNK3oSpUA4PDPuk8gtto7aj1NActwkUwbjgCBgVDF4QxsUCUPiUpHvJVky4e?cluster=devnet) |
| 10 | 청약 | `subscribe` | 성공 |  | 15,000 | 47,573 | [5jq22Ffj…FGXX](https://explorer.solana.com/tx/5jq22Ffjf6owq8xTqyJaMdbaEaS9u2gpXKhHLKkTsCkFVzaFWX2gxBjgwCkWTCAY3JApw3yiWgM24fyHhJQcFGXX?cluster=devnet) |
| 11 | 한도 초과 청약 | `subscribe` | 거절 | 1인 한도 30,000,000원 초과 (InvestorCapExceeded, 6003) | 15,000 | 30,462 | [5hDCQYGP…Vg6y](https://explorer.solana.com/tx/5hDCQYGPtcDUHE7Zui99ttDeD3DaK9DD73hkuMgsx2HnMKSF57a4mbKtY64PkhXGB7ghqUz8XX6B63FyhpNpVg6y?cluster=devnet) |
| 12 | 풀 활성화 | `activate_pool` | 성공 |  | 10,000 | 20,419 | [J2DbzLnL…iZ4f](https://explorer.solana.com/tx/J2DbzLnLUgsTZTxi1XpWTy1srvpjNWm2tqewX2iiUxM8ytHAqzh1FGKdMtVL4faF3QzLb9yzHfk1Xu2prg4iZ4f?cluster=devnet) |
| 13 | 기준선 선박의 운항보고에 스크러버 미가동 표시 | `submit_voyage` | 거절 | 보퍼트 값이 범위 밖(12 초과, 또는 스크러버가 아닌 선박의 미가동 표시) (InvalidBeaufort, 6019) | 10,000 | 52,091 | [5fVkCNH5…iBKA](https://explorer.solana.com/tx/5fVkCNH5JckHcpdHnQT44y3c89CCqnCSSfAU6GecFKss2mXgt89PV7oHqcYAMnBgJjGqfxwG5eTeUANutE4hiBKA?cluster=devnet) |
| 14 | 순서가 어긋난 운항보고 제출 | `submit_voyage` | 거절 | 항차 번호가 다음 순번이 아님(앞 항차를 먼저 제출해야 함) (InvalidVoyageNumber, 6020) | 10,000 | 40,126 | [3GKyDLAH…vGjf](https://explorer.solana.com/tx/3GKyDLAHTkR2YbJ11BfxuL9KtMbSb8yzYUTnup8RbeHJJR4b4qsYM44mt5v4zAwGFBwFz6oHMmfGjo5C8tzsvGjf?cluster=devnet) |
| 15 | 운항보고 제출 | `submit_voyage` | 성공 |  | 10,000 | 63,888 | [beZxb2hn…xMsy](https://explorer.solana.com/tx/beZxb2hnRHxa4PjRdfc7aAPozDMJKSAXnC8Du375CgkCu98cMBrgzuhGxrdjrx7qsK6FhgV5q94pDdhMFCUxMsy?cluster=devnet) |
| 16 | 미검증 항차 정산 | `settle_voyage` | 거절 | 검증되지 않은 항차 (VoyageNotVerified, 6008) | 10,000 | 64,119 | [5JGf6r61…BLQp](https://explorer.solana.com/tx/5JGf6r61KJzBfc5ujKwbfQDJPFhaVNXH8ndvV1nF3byiw1H4PgC6pTFn86umr9EEAeVKWjWFjpMfsWzsAYCdBLQp?cluster=devnet) |
| 17 | 검증 승인 | `verify_voyage` | 성공 |  | 10,000 | 48,539 | [8KLDSi9F…KWqE](https://explorer.solana.com/tx/8KLDSi9F2LbYqh3nJi9U93ntS2FEMW1ZWXsbqBYzrMuKAh569VNW8wjD7PbX7jedN9xNfrkUkggW6KmQ9GNKWqE?cluster=devnet) |
| 18 | 정산 | `settle_voyage` | 성공 |  | 10,000 | 88,848 | [5LvNBkkD…dChm](https://explorer.solana.com/tx/5LvNBkkDy1Gefh2AwQ1Lpk8rbYy6w1ZZQwAQyEGdDHJEbUbtG3R2DBe9pY2AziqWa9rXTr784iw6xT6ewjfPdChm?cluster=devnet) |
| 19 | 분배금 청구 | `claim` | 성공 |  | 10,000 | 29,297 | [3dRQA4VT…S199](https://explorer.solana.com/tx/3dRQA4VTFQrqGjbfk1uzCniSe8Fuwa1PHPU9KjkJm3CogQvTEPW2pUzZD32vtF4S7B64n7xjDKddcNw6q1YXS199?cluster=devnet) |
| 20 | 청구액 없는 청구 | `claim` | 거절 | 청구할 분배금이 없음 (NothingToClaim, 6010) | 10,000 | 26,982 | [5AcCyhgY…oSZa](https://explorer.solana.com/tx/5AcCyhgYXQBA2NVg5wn9FEs3goAumJNbCKZD87JzmAH3iRsAP96jaQRgPxXjZsutyiW9aVEyUHVraBaJ78ZcoSZa?cluster=devnet) |
| 21 | 적격자 간 이전 | `transfer_units` | 성공 |  | 15,000 | 51,964 | [4UDJekiv…o9hG](https://explorer.solana.com/tx/4UDJekiv1HKKostUGGA7qefmB9prqHNx8FNX5FyVuExMWfFon3Sat9p9h2ggkp8wKFh7Xe6zNGZbrWW9L13Xo9hG?cluster=devnet) |
| 22 | 받는 쪽 한도 초과 이전 | `transfer_units` | 거절 | 받는 지갑의 1인 한도 30,000,000원 초과 (InvestorCapExceeded, 6003) | 15,000 | 28,552 | [b1YCpWMQ…HRRR](https://explorer.solana.com/tx/b1YCpWMQfwMdThCKWEAgjtD8WPccYnP2B6L3Z5fgQ8zE7sRL9VZUVB6tnBxK241ewZbYM6eyWPXCZJV6HxDHRRR?cluster=devnet) |
| 23 | 미적격 지갑 이전 | `transfer_units` | 거절 | 받는 지갑이 적격 투자자가 아님 (NotEligible, 6002) | 15,000 | 32,974 | [4ncTnXh9…Qkjy](https://explorer.solana.com/tx/4ncTnXh9zziJCxaARt1BiVPmeDNoDyu6MCb6mCsJfgmsGzCjNMduSTLWShJXq8TJveNno6ccZBp8vEToL4BbQkjy?cluster=devnet) |
| 24 | 승인된 적 없는 지갑 이전 | `transfer_units` | 거절 | 적격 승인을 받지 않은 지갑 (AccountNotInitialized, 3012) | 15,000 | 12,626 | [5BM8NHyJ…VMSh](https://explorer.solana.com/tx/5BM8NHyJu8K8GZ5Ve3oarBccyyfaEUacUkASiSfexDf1WL5fhVN6rcZaKeFdKZZtuivn4vM9nnq7wgACUE7yVMSh?cluster=devnet) |
| 25 | 자기 자신에게 이전 | `transfer_units` | 거절 | 보내는 지갑과 받는 지갑이 같음 (SelfTransfer, 6030) | 15,000 | 28,599 | [5DDiCZE2…MXvc](https://explorer.solana.com/tx/5DDiCZE2cCbvVbsnWpC3MzfB4We5ELjdke6Z2d34xe2pa7XhUcmnRgCgxe4BSWbPv8LzW4pwCADH9im18CLgMXvc?cluster=devnet) |
| 26 | 적격 해제 | `approve_investor` | 성공 |  | 10,000 | 31,213 | [5F8RHMFq…cABS](https://explorer.solana.com/tx/5F8RHMFqrdm5tLFVpwVC52Dv5FwhPBWkiMfT27dAxP2PArM8XL872pEqLgWdVKcGjDVsS2d3ZZzhZ8t5b2hCcABS?cluster=devnet) |
| 27 | 적격 해제된 지갑 이전 | `transfer_units` | 거절 | 받는 지갑이 적격 투자자가 아님 (NotEligible, 6002) | 15,000 | 28,474 | [7Qu7MbBo…5YPA](https://explorer.solana.com/tx/7Qu7MbBowiMfzWrsrekXt5418qNP5B98VBggh6RqtvJaA8dD8c2kw75Crb19zviofamu4jqUepAj88jESC75YPA?cluster=devnet) |
| 28 | 적격 승인 | `approve_investor` | 성공 |  | 10,000 | 31,212 | [2fL2YtUR…YE41](https://explorer.solana.com/tx/2fL2YtURsMsUP2YtATxjQaVJhLLBEdFniNFcScxj7dJcEift5Aad58zQ3gr6yCmKpbuqoEPhdTNBFEPLVdcEYE41?cluster=devnet) |
| 29 | 지갑 직접 전송 | `transfer_checked` | 거절 | 동결된 계정에서는 직접 이전할 수 없음 (AccountFrozen, 17) | 10,000 | 6,219 | [3paEBD9w…32sJ](https://explorer.solana.com/tx/3paEBD9wfTTccorh21R3r6GC6VxXjj7H3Y4XrkB3BVDado4ftogGhtWXxJZKS5ThA1xu4TimoWo9P4LULJW632sJ?cluster=devnet) |
| 30 | 총량 대사(일치) | `reconcile_supply` | 성공 |  | 10,000 | 14,563 | [ApAfMbjD…J8RS](https://explorer.solana.com/tx/ApAfMbjDUkgHiiwJxdrDmSAU7ZXDvMWX3cnbEG651oTM86NP7RTW9DoCmZdGKkt42PXZGJ5eWBhSUdyKBNdJ8RS?cluster=devnet) |
| 31 | 총량 대사(불일치) | `reconcile_supply` | 성공 |  | 10,000 | 14,562 | [2hQxCj7t…mtAR](https://explorer.solana.com/tx/2hQxCj7tZaHwLKio91oqEAKH3HkCF7vsseqksLMvm9httdWCVLw3ZB17aMVsHEdXxNAKQNkNARV2qRED3UgVmtAR?cluster=devnet) |
| 32 | 9900014-2 운항보고 제출 | `submit_voyage` | 성공 |  | 10,000 | 50,168 | [4qNAbNnH…vLX6](https://explorer.solana.com/tx/4qNAbNnH6GTgaznxBcH4PvL814m8v3PNeEgRPM9GJ8KywwPfBuKW9HeT1YkbLQovL9Kc8CG4MUQwG9z83eeovLX6?cluster=devnet) |
| 33 | 9900014-2 검증 승인 | `verify_voyage` | 성공 |  | 10,000 | 43,023 | [4wSqcHJG…cuKA](https://explorer.solana.com/tx/4wSqcHJGYtCP6GiJKBwWaRyVPJ62dobZmKQFzW3K8NvsdZxZdtWeFj5hCspLbptyJCKDVgWQQGfKAbChJBkucuKA?cluster=devnet) |
| 34 | 9900014-2 정산 | `settle_voyage` | 성공 |  | 10,000 | 85,165 | [5fW42vUC…yFdM](https://explorer.solana.com/tx/5fW42vUCuwiVdvtuBFLumb676sSgvJnDveWNJMLeE1XSkcayurGwggUYf7YGpPNNgrTNEyaoMB8hNkJzwcdEyFdM?cluster=devnet) |
| 35 | 9900026-1 운항보고 제출 | `submit_voyage` | 성공 |  | 10,000 | 47,473 | [pvAa2zek…M6MX](https://explorer.solana.com/tx/pvAa2zekkQb5CofDy9ngADB7nDaN6B9e73Wzimy5kT36fEFNhpjt6v1L4oYRMrTjiLgwRrhdRWUAonCYQzUM6MX?cluster=devnet) |
| 36 | 9900026-1 검증 승인 | `verify_voyage` | 성공 |  | 10,000 | 39,420 | [4fQeb4cd…vwa8](https://explorer.solana.com/tx/4fQeb4cddPtvUmxAJUactG9iw7YDvKGAPtNQjmE7fRVnAtfJUaHa2mZ4hSwzRTGRdUJe7tCqfWWL6XikpBN9vwa8?cluster=devnet) |
| 37 | 9900026-1 정산 | `settle_voyage` | 성공 |  | 10,000 | 82,536 | [q9hBdyFz…yq4E](https://explorer.solana.com/tx/q9hBdyFzQJ5oAuMxLrc8fUAx78WdfGNGKFbRLLJuqsMmAgwwWjbkCpcF72NPLJgwubLihAauNUGRxZPLaL4yq4E?cluster=devnet) |
| 38 | 9900026-2 운항보고 제출 | `submit_voyage` | 성공 |  | 10,000 | 49,442 | [yn96kQ1t…YnLS](https://explorer.solana.com/tx/yn96kQ1teCtJkYzMHfBQX1ztxMNfmpXhrZjUcjk6WrMvT4JagB37mY43QZ5t1efis6QqR4QokAcwy9FkU62YnLS?cluster=devnet) |
| 39 | 9900026-2 검증 승인 | `verify_voyage` | 성공 |  | 10,000 | 42,304 | [4kQJE1F1…5fy4](https://explorer.solana.com/tx/4kQJE1F1zfoRq2By4xQ44Ga44ScRyAoEPd1dAi53DgbWkmh7QoEUVDUpz9FzRVxSwU6twbVpfo34ZyWKw9SD5fy4?cluster=devnet) |
| 40 | 9900026-2 정산 | `settle_voyage` | 성공 |  | 10,000 | 84,639 | [4Jvja6k6…RT8K](https://explorer.solana.com/tx/4Jvja6k6NcX1KmffoB2xwWyJmSC792tjhPz2ShzmaHWFZb8TejDNX1ebmSVhk65XTTJyBYnmTU3MU2YtqR6WRT8K?cluster=devnet) |
| 41 | 9900026-3 운항보고 제출 | `submit_voyage` | 성공 |  | 10,000 | 51,670 | [2mUa43Nj…YNaV](https://explorer.solana.com/tx/2mUa43Njnjuz9cPweBGMDoqNXfGE11PryQVJdCHrUMNoqquhagJdL1KN23cygqabAierqXERKEdv8EpXsCuYNaV?cluster=devnet) |
| 42 | 9900026-3 검증 승인 | `verify_voyage` | 성공 |  | 10,000 | 43,166 | [JwogbkS9…quDH](https://explorer.solana.com/tx/JwogbkS9Jb8UzwnxLfpexqRmrZQxszH7Jv3fFwL96ubqLbafqe4WpeN5tvfm1Az2xd9eDgdzymTpnWo9dmYquDH?cluster=devnet) |
| 43 | 9900026-3 정산 | `settle_voyage` | 성공 |  | 10,000 | 73,566 | [4FTtEDLs…S1wZ](https://explorer.solana.com/tx/4FTtEDLssa4qSaMkJxAaxuBWbryQRbM21X7uzvRm8HxWaPmVNcGx44yVoHn9n9U5QGNvbDhLiAFAW8yT6urTS1wZ?cluster=devnet) |
| 44 | 9900038-1 운항보고 제출 | `submit_voyage` | 성공 |  | 10,000 | 59,878 | [5gaLZQJL…WnBY](https://explorer.solana.com/tx/5gaLZQJLZfVMdgqhrvg5BsMBnGK8mskoXwVUXvvHCNhjnUhUm7HPTMGMZMqPM4NbPr5BCp72rLejhRVT4VbJWnBY?cluster=devnet) |
| 45 | 9900038-1 검증 승인 | `verify_voyage` | 성공 |  | 10,000 | 47,704 | [66dudRt5…jShD](https://explorer.solana.com/tx/66dudRt5B4kkjWTr6pVjgqo3AmhJSEX68aeLNWyUdYPFkPXiMQsz5px81nciktX8sZVB283pmhjSEmN2wB6cjShD?cluster=devnet) |
| 46 | 9900038-1 정산 | `settle_voyage` | 성공 |  | 10,000 | 88,322 | [8KMnoW4U…wVg7](https://explorer.solana.com/tx/8KMnoW4U383L7fQ7WRgc9LKGHCTaApiRDoToiNx2JR9EDqonoaq2mbUvXRjwnUqHFCb1KYWwUhNPQLnPV24wVg7?cluster=devnet) |
| 47 | 9900038-2 운항보고 제출 | `submit_voyage` | 성공 |  | 10,000 | 51,178 | [THPtj5yH…G76L](https://explorer.solana.com/tx/THPtj5yHMrAJqdKZ7GB3VaQRU8VKqChTba85nZJRRTc1cHXFxYJZ4nTRiXJQXtxVqTy18AJtqxfLxL3Pwy3G76L?cluster=devnet) |
| 48 | 9900038-2 검증 승인 | `verify_voyage` | 성공 |  | 10,000 | 43,791 | [3iyAkQrQ…caua](https://explorer.solana.com/tx/3iyAkQrQyyYvXAbEGiFyuemFeGah9kQMqprtcDtyDmJBGupJtNwY4BrYu6En7fgPUjfM3XfPH72cP6uUkJMmcaua?cluster=devnet) |
| 49 | 9900038-2 정산 | `settle_voyage` | 성공 |  | 10,000 | 85,691 | [2U2puTGo…NaPq](https://explorer.solana.com/tx/2U2puTGoz2i5uZq9RTNq9ZHukYZ76TKjjbc2z6YDCnYhR2qwQBn6eWQ1Z4Sz8N3RkPqvyW2NCqaMP6mQh5mgNaPq?cluster=devnet) |
| 50 | 미승인 지갑 적격 승인 | `approve_investor` | 성공 |  | 10,000 | 53,001 | [4MekAHWL…xTQM](https://explorer.solana.com/tx/4MekAHWL4g2NYjQ8tEYieMh4kt9QaxWiibVmCBuoh2SmVeT4H74fYwqW4B78T8snhDmesLZftCVn8mnLr1tsxTQM?cluster=devnet) |
| 51 | 분배금 청구(2차) | `claim` | 성공 |  | 10,000 | 29,297 | [3mH6gdC7…gCe3](https://explorer.solana.com/tx/3mH6gdC7w8HB8xVDGh38LJCM5HX8gXhcoboz3v9SUQhYGgnjrZuEvTXpgyVJi8YvSrhBmGSYy65DU1kGz85ugCe3?cluster=devnet) |

<p>표 2. 단계별 트랜잭션</p>

## 2. 항차 1건의 산정·정산 비용

대상은 IMO 9900014의 1항차이며 지급액은 19,787,637원이다.

| 명령 | 수수료(lamports) | 연산량(CU) | 탐색기 |
|---|---|---|---|
| `verify_voyage`(절감량 산정) | 10,000 | 48,539 | [링크](https://explorer.solana.com/tx/8KLDSi9F2LbYqh3nJi9U93ntS2FEMW1ZWXsbqBYzrMuKAh569VNW8wjD7PbX7jedN9xNfrkUkggW6KmQ9GNKWqE?cluster=devnet) |
| `settle_voyage`(분배) | 10,000 | 88,848 | [링크](https://explorer.solana.com/tx/5LvNBkkDy1Gefh2AwQ1Lpk8rbYy6w1ZZQwAQyEGdDHJEbUbtG3R2DBe9pY2AziqWa9rXTr784iw6xT6ewjfPdChm?cluster=devnet) |
| 합계 | 20,000 (0.000020 SOL) | 137,387 | |

<p>표 3. 산정과 정산의 수수료 합</p>

## 3. 가격차 방식(스크러버) 풀

풀은 [부산 스크러버 리스 1호(모의) 8093244109380318454](https://explorer.solana.com/address/75gtVdgAYTuizGL6D41HyWRuv5Vid1tw4xfTvT6Ba2C9?cluster=devnet)이고 선박은 스크러버 1척이다. 절감액은 스크러버 가동 구간의 고유황유 소모량을 저유황유로 대체했을 때의 연료비(등가 보정 적용)에서 실제 고유황유 연료비를 뺀 값이다. 산정에 쓴 가격차는 258,609원/t이다. 이 풀의 생성부터 청구까지 릴레이어가 낸 비용은 0.018057 SOL이다.

| 항차 | 대상 소모량(kg) | 인정량(kg) | 절감액(원) | 지급액(원) | 검증 연산량(CU) | 정산 연산량(CU) | 검증 | 정산 |
|---|---|---|---|---|---|---|---|---|
| 9900041-1 | 525,330 | 520,076 | 111,292,766 | 55,646,383 | 38,179 | 83,601 | [링크](https://explorer.solana.com/tx/52rHKDLtZTX51FJp15qao36QksrKPhZJkZQY1P7uajKHBfZG1kAC714RNS5UWjhEr5fEY3fwiCuVSSigvrDXKvf4?cluster=devnet) | [링크](https://explorer.solana.com/tx/Ygy7qHAZV7jys9Ur9qDFDy4g8AwB7qWrnDiuACXM4T5gfAoqjtLSRzNJUA98sf24RNX2aeFGv2z2M9znsFb5f1k?cluster=devnet) |
| 9900041-2 | 512,620 | 507,493 | 108,600,115 | 54,300,057 | 40,883 | 86,230 | [링크](https://explorer.solana.com/tx/4mEhNA3KEKX3h4XEb2yPFUVxTV8pmctGQFEeF3uhJTZuF3nwuDQ64T9a59TLsnxEFrN82Akwj4zqnb9aWEKwTpuo?cluster=devnet) | [링크](https://explorer.solana.com/tx/4RybV2JhGLw3qeE2AZUGhtvv6Gw7mrrKZcdqCStazZRNewYNha1zUM1jRT6WAdWb8TAdGDpKeAMYoh5VnjMupm4G?cluster=devnet) |
| 9900041-3 | 0 | 0 | 0 | 0 | 41,620 | 75,660 | [링크](https://explorer.solana.com/tx/3e5nnUtPFfJTYdjUyNLWfvm2WtPQvRWCP8YTfwEt5hwUAEpyFHKcxRV3RQndzoZgFHn9QRbAhDDcX9AXYoGCVsGh?cluster=devnet) | [링크](https://explorer.solana.com/tx/PWha8uLWeeEBP9ze3SHydXn5HDp2uYmmYVS5W2gbBjz46x6ttDxHrpU2DgTHXzAZCfvZhHxCBhCNf5ycZHnjKGz?cluster=devnet) |

<p>표 4. 스크러버 항차의 산정 결과와 연산량. 지급액 0은 스크러버 고장으로 전 구간 미가동인 항차다</p>

| # | 단계 | 명령 | 결과 | 오류 사유 | 수수료 | 연산량 | 탐색기 |
|---|---|---|---|---|---|---|---|
| 1 | 스크러버 풀 생성 | `create_pool` | 성공 |  | 10,000 | 99,060 | [wiLXEyGg…4cum](https://explorer.solana.com/tx/wiLXEyGgWf4aiyZmsd1RiyJW7Bhxy1dTX7Mwyxbhi4qdhYZshpyZ6LkUxdjQqXP7vXoGtck5mkBmDSUFMJJ4cum?cluster=devnet) |
| 2 | 스크러버 풀 생성 | `mint_to` | 성공 |  | 10,000 | 40,989 | [3BgTKLMp…yY4a](https://explorer.solana.com/tx/3BgTKLMpi6M6a82dBtCefwwh6xR1iQTCn22M3BaL6GLUFpNpK7egLi6QjKXuMbYzZuB9dZ6bjKHbqYVckTe1yY4a?cluster=devnet) |
| 3 | 스크러버 풀 생성 | `register_vessel` | 성공 |  | 10,000 | 47,028 | [8AUSsUnF…UDTZ](https://explorer.solana.com/tx/8AUSsUnFcSDFiKBJ9q9b8KuFLf8L77uoYuk1NcSVBay5n8HUxdHjqLC9XK2mcYSXST4WUKDvcNDCsk9nQ3jUDTZ?cluster=devnet) |
| 4 | 스크러버 풀 생성 | `approve_investor` | 성공 |  | 10,000 | 56,005 | [2fePapnv…ycTt](https://explorer.solana.com/tx/2fePapnvshSeyFUEB6GnNRCTRE94dPXT1V8wZa1X3MCkHfS5XeHmH8Jfg4RAgT2W6ixJEpTCV1sCzKHo1s1ycTt?cluster=devnet) |
| 5 | 스크러버 풀 생성 | `approve_investor` | 성공 |  | 10,000 | 50,008 | [XkJ7R4bC…ky5R](https://explorer.solana.com/tx/XkJ7R4bC76Vtni3Bu6SAjvcjN9PX4vrYwdpt8vJqXVrBViKuEeQcbZK3AgQ7oA3MxzbNLBfJTkNoSXN5zU6ky5R?cluster=devnet) |
| 6 | 스크러버 풀 생성 | `subscribe` | 성공 |  | 15,000 | 119,873 | [4iCTa5mi…H3NF](https://explorer.solana.com/tx/4iCTa5mi1sA6st9UnmJvu6LHnqJf41Y8VKgm2X4BacFgm2gKDa2qm1uui3B8DQD1X81Z77KrXZi1GfedZ4WzH3NF?cluster=devnet) |
| 7 | 스크러버 풀 생성 | `subscribe` | 성공 |  | 15,000 | 103,429 | [29hrnceS…EqP3](https://explorer.solana.com/tx/29hrnceSGfkzjt2TrR6KLCaSFa6s8oxDpBHxio7mcJ7M3TUqWe56G1UA4Q1BqYo7qwDYUnPBE3z3nV5FAhDdEqP3?cluster=devnet) |
| 8 | 청약 | `subscribe` | 성공 |  | 15,000 | 49,077 | [3x4YyCHR…mXup](https://explorer.solana.com/tx/3x4YyCHRkn5jzGbL9H4UxgCGqn8cseEY3QR75Sa2nNRqLRVmk9No2RQ41k32vq9i1xJScyWSXJLdC4xXUDZ9mXup?cluster=devnet) |
| 9 | 풀 활성화 | `activate_pool` | 성공 |  | 10,000 | 20,423 | [4M8NvX3i…p6ct](https://explorer.solana.com/tx/4M8NvX3ioNeGy9icxamVvUSzb3JPgcFXVpqZQPcA8ZgHFys8ozuuVbbr8t79KdiC3V5LCADYM5bhgpn1sUDjp6ct?cluster=devnet) |
| 10 | 9900041-1 운항보고 제출 | `submit_voyage` | 성공 |  | 10,000 | 47,693 | [5aqqdCjv…gSZM](https://explorer.solana.com/tx/5aqqdCjvwHfTrcCVAYi5JavKZRGNuLsvda2w48tFRUJBUf8Trb8gvSxRbM3gB9VNett6g5Hc9pfkr769yJScgSZM?cluster=devnet) |
| 11 | 9900041-1 검증 승인 | `verify_voyage` | 성공 |  | 10,000 | 38,179 | [52rHKDLt…Kvf4](https://explorer.solana.com/tx/52rHKDLtZTX51FJp15qao36QksrKPhZJkZQY1P7uajKHBfZG1kAC714RNS5UWjhEr5fEY3fwiCuVSSigvrDXKvf4?cluster=devnet) |
| 12 | 9900041-1 정산 | `settle_voyage` | 성공 |  | 10,000 | 83,601 | [Ygy7qHAZ…5f1k](https://explorer.solana.com/tx/Ygy7qHAZV7jys9Ur9qDFDy4g8AwB7qWrnDiuACXM4T5gfAoqjtLSRzNJUA98sf24RNX2aeFGv2z2M9znsFb5f1k?cluster=devnet) |
| 13 | 9900041-2 운항보고 제출 | `submit_voyage` | 성공 |  | 10,000 | 51,889 | [4cdF8kjk…1Tfy](https://explorer.solana.com/tx/4cdF8kjkXE2S5g1NcxjpZvVXCg7cD7DZ17d6SpsqzkGma47BjfLKpBbXiZDt1JFe6JxWN5sWEW57q6MyPTf61Tfy?cluster=devnet) |
| 14 | 9900041-2 검증 승인 | `verify_voyage` | 성공 |  | 10,000 | 40,883 | [4mEhNA3K…Tpuo](https://explorer.solana.com/tx/4mEhNA3KEKX3h4XEb2yPFUVxTV8pmctGQFEeF3uhJTZuF3nwuDQ64T9a59TLsnxEFrN82Akwj4zqnb9aWEKwTpuo?cluster=devnet) |
| 15 | 9900041-2 정산 | `settle_voyage` | 성공 |  | 10,000 | 86,230 | [4RybV2Jh…pm4G](https://explorer.solana.com/tx/4RybV2JhGLw3qeE2AZUGhtvv6Gw7mrrKZcdqCStazZRNewYNha1zUM1jRT6WAdWb8TAdGDpKeAMYoh5VnjMupm4G?cluster=devnet) |
| 16 | 9900041-3 운항보고 제출 | `submit_voyage` | 성공 |  | 10,000 | 55,127 | [5HJCsn52…bEPU](https://explorer.solana.com/tx/5HJCsn52iPA4W3EJTigwLEC4Vn1Ay7aaXZYqiAKuDV9fh8KT5v6k847G1ZjqRYeS6rgGLAtQVLi8TjzDwPecbEPU?cluster=devnet) |
| 17 | 9900041-3 검증 승인 | `verify_voyage` | 성공 |  | 10,000 | 41,620 | [3e5nnUtP…VsGh](https://explorer.solana.com/tx/3e5nnUtPFfJTYdjUyNLWfvm2WtPQvRWCP8YTfwEt5hwUAEpyFHKcxRV3RQndzoZgFHn9QRbAhDDcX9AXYoGCVsGh?cluster=devnet) |
| 18 | 9900041-3 정산 | `settle_voyage` | 성공 |  | 10,000 | 75,660 | [PWha8uLW…jKGz](https://explorer.solana.com/tx/PWha8uLWeeEBP9ze3SHydXn5HDp2uYmmYVS5W2gbBjz46x6ttDxHrpU2DgTHXzAZCfvZhHxCBhCNf5ycZHnjKGz?cluster=devnet) |
| 19 | 분배금 청구 | `claim` | 성공 |  | 10,000 | 29,301 | [4euqfwaA…mmzC](https://explorer.solana.com/tx/4euqfwaAmSn21NPecHhbm4DB9gghSNXCkJWT69PjnYSXy3rFYgqQXShShWo2U2eVSKzKmG6bFvQ5u97v75C3mmzC?cluster=devnet) |

<p>표 5. 스크러버 풀의 단계별 트랜잭션</p>

운항보고 제출(`submit_voyage`)은 수수료 10,000 lamports, 연산량 63,888 CU이고 항차 계정의 임대료가 따로 든다.
