# 트랜잭션 링크 표

이 문서는 `scripts/tx-links.ts`가 `scripts/e2e.ts`의 실행 기록으로 만든 생성물이다. 직접 고치지 않는다.

| 항목 | 값 |
|---|---|
| 클러스터 | 로컬 검증자(localnet). 탐색기 링크는 같은 PC에서 검증자가 떠 있을 때만 열린다 |
| 프로그램 | `AZqaZWK4qHdZume7GsxDLTVqXMCr2VbCqyPJoa2Tjfen` |
| 풀 | [4089180698722968225](https://explorer.solana.com/address/51rp1UUKP3diq59BmvAnm6cpwXwjkBg3SV5KsNRNqskK?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 실행 시각(UTC) | 2026-12-07T18:58:57.559Z |
| 트랜잭션 | 31건(성공 20건, 거절 11건) |
| 세션 생성 시간 | 0.9초(트랜잭션 9건) |
| 세션 하나의 비용 | 0.040795 SOL(수수료와 계정 임대료, 릴레이어 부담) |
| 전 흐름의 비용 | 0.046219 SOL(세션 생성 포함) |

<p>표 1. 실행 개요</p>

## 1. 단계별 트랜잭션

거절된 트랜잭션도 사전 시뮬레이션 없이 보내 서명이 체인에 남는다. 수수료 단위는 lamports, 연산량 단위는 CU다.

| # | 단계 | 명령 | 결과 | 오류 사유 | 수수료 | 연산량 | 탐색기 |
|---|---|---|---|---|---|---|---|
| 1 | 세션 생성 | `create_pool` | 성공 |  | 10,000 | 109,902 | [j5XhWjQH…RwLv](https://explorer.solana.com/tx/j5XhWjQHcDzAkDnvWcfgkMLbMksk3k2sxFRsM5MhQTHTcUZp5iYQUFhYsWmGkvpSrBt3EGcYAY4aNWdep6nRwLv?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 2 | 세션 생성 | `mint_to` | 성공 |  | 10,000 | 61,430 | [64YTq7nD…EVoH](https://explorer.solana.com/tx/64YTq7nDtCKZ5hgyXUJMRM1CXaw7r4g2Yokjm38gadFM213kWAe3abLMttiLJbpMa2vcWiPWHhDCmgpFpfoEEVoH?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 3 | 세션 생성 | `register_vessel` | 성공 |  | 10,000 | 48,003 | [3szwY3Ka…DQ4B](https://explorer.solana.com/tx/3szwY3KaZA8Eses7BfB8H1MNQmNQ8sUC5qeSH1Xu4HRJ2HoPdU1YQqNpc3LqGqbdRen6s8pakJLbrzxBaq4EDQ4B?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 4 | 세션 생성 | `register_vessel` | 성공 |  | 10,000 | 48,003 | [5x7aABoF…1An6](https://explorer.solana.com/tx/5x7aABoFS9ngfFZM6FGx21butMUWsBt2vLRW5AGSKzSEwHvqmZEJ55s1PxaN3PvaekcZkgxNvEMGYVMCEdtt1An6?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 5 | 세션 생성 | `register_vessel` | 성공 |  | 10,000 | 49,503 | [3w7TbV29…EKxv](https://explorer.solana.com/tx/3w7TbV29DVddn6AeehrZGznhniRjhJ7bLLMVF4CYVVGWSZm2e8h49iQE6xCDrS7i7m1cqTmw9ebuTs3zG9ozEKxv?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 6 | 세션 생성 | `approve_investor` | 성공 |  | 10,000 | 48,221 | [24Xa4BcQ…eWMq](https://explorer.solana.com/tx/24Xa4BcQiNe3zGnZpr3Y8uqAVF88xaR6WzpNKsNc6s39VSjakmrANg8oQcDk57RyzVACmxxpw46y6Y28nfK4eWMq?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 7 | 세션 생성 | `approve_investor` | 성공 |  | 10,000 | 48,224 | [5gb2RhNC…BPWS](https://explorer.solana.com/tx/5gb2RhNCBB8MQy8CcQvK8wmT7S9zybXK8LKRu2e7TvKvwKoZTa4VbF8SPZQsVFo74fNFGXi3fg5RDyX1quFpBPWS?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 8 | 세션 생성 | `subscribe` | 성공 |  | 15,000 | 103,714 | [5HfPWgHB…G1Lt](https://explorer.solana.com/tx/5HfPWgHBCvfUqe7Ars6Z1BCAibbcgzYKPvFkziFJcfVukLKzxJ1LR86JhfNf1c7xrAsNUNmbaJBwrpaDunYiG1Lt?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 9 | 세션 생성 | `subscribe` | 성공 |  | 15,000 | 120,276 | [4qR1yyS2…S553](https://explorer.solana.com/tx/4qR1yyS24D7sKec5o47V2qjh7yAm6BRScpxuPG7n53FHfvgVy6wGahhPBMpUWQpCdGZd5or92qFbvz2Q7Y5S553?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 10 | 청약 | `subscribe` | 성공 |  | 15,000 | 54,208 | [2PsCpWQG…S2U3](https://explorer.solana.com/tx/2PsCpWQGnBeBf4QSdEnu8c4zzoTST11jMVda2wfAkVGxeMF11do8PsLTcQzXpGgcVxMEbLwyJyZmbupprv13S2U3?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 11 | 한도 초과 청약 | `subscribe` | 거절 | 1인 한도 30,000,000원 초과 (InvestorCapExceeded, 6003) | 15,000 | 31,157 | [3QftTXcW…MoBE](https://explorer.solana.com/tx/3QftTXcWVEi3sHdCcjReKypE2oHCyzG6h2ZrwYb37m51eykhLz8MLrYEHYERrBe1zLx7JaBbzv51KK8Bm7usMoBE?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 12 | 풀 활성화 | `activate_pool` | 성공 |  | 10,000 | 27,339 | [2WNaXG1z…x5yu](https://explorer.solana.com/tx/2WNaXG1zVgbGUBKfQAESU8B9wHpmtEivLDXcvAKynHbrQbgnjDVc6SxR6uamkjq4qMNXPAhJh1uRGgmnjY4wx5yu?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 13 | 순서가 어긋난 운항보고 제출 | `submit_voyage` | 거절 | 항차 번호가 다음 순번이 아님(앞 항차를 먼저 제출해야 함) (InvalidVoyageNumber, 6020) | 10,000 | 38,299 | [52s4eyWb…jckS](https://explorer.solana.com/tx/52s4eyWb4VMVERefyBwrBKwcT7bmhy3SXNY9RToskawQDC663dLjeW8jPMArYq8YkmVm4uXZ6VXidKd42tvvjckS?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 14 | 운항보고 제출 | `submit_voyage` | 성공 |  | 10,000 | 55,747 | [2KBTh7AG…Y6dk](https://explorer.solana.com/tx/2KBTh7AGyoFCxpqcD81XNcQyAwsyKheALjatLPp8v2eggbmbY5veU1TuzkofSAwdxcR7AGbUtqK9n7Lyhc6NY6dk?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 15 | 미검증 항차 정산 | `settle_voyage` | 거절 | 검증되지 않은 항차 (VoyageNotVerified, 6008) | 10,000 | 62,205 | [qwLoTqNu…kFLw](https://explorer.solana.com/tx/qwLoTqNuoG9uk5Q4cHXoccL71b6UE8Yz1Ls8q2HVnHJDm56iJUtSMCH2tksQpw6Yk8k6tgVStHqNQy9P1FakFLw?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 16 | 검증 승인 | `verify_voyage` | 성공 |  | 10,000 | 48,381 | [gq9nwpmR…4dam](https://explorer.solana.com/tx/gq9nwpmRCjeQqUxW6s5amYc6QoZR2sMxHzA1UJstVWYFU2pLyPRThcQrUh2Fg74nPMm9BBUGhG19FoAqjGZ4dam?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 17 | 정산 | `settle_voyage` | 성공 |  | 10,000 | 114,588 | [3QCSj4Rj…RjaW](https://explorer.solana.com/tx/3QCSj4RjpSdJNzdPxNWBR6VEMaLaxN2FaFbUSPbRJZB24hDGxazeiPbFPxt9K9k7h3pHXvUAaJ2vV3Tc9QXeRjaW?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 18 | 정산된 항차 재정산 | `settle_voyage` | 거절 | 이미 정산된 항차 (AlreadySettled, 6009) | 10,000 | 62,209 | [2Sb4eTqL…6Mqo](https://explorer.solana.com/tx/2Sb4eTqLQptcX1fzdYjyVsdGwqvAKKxckjwz9zWAXVcbhE3b3AdKEFmXdji5q84gPSaLGAQ3JC8VU4b9wRkR6Mqo?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 19 | 분배금 청구 | `claim` | 성공 |  | 10,000 | 31,633 | [sFZuZSv1…rra2](https://explorer.solana.com/tx/sFZuZSv1CwQzTQuQEuBhS9CVNv8CwYASf19tzRkw11YJijHKZTKwd6MWMaHXJBtw22CcRHtiCRacXA2vJGXrra2?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 20 | 청구액 없는 청구 | `claim` | 거절 | 청구할 분배금이 없음 (NothingToClaim, 6010) | 10,000 | 22,741 | [5e3UuVh9…r6ST](https://explorer.solana.com/tx/5e3UuVh9TPhDgH55rFe1QvSj3hLubJ9YuV7ty8LZgtfqCR4bua6wTrKRJngGX1HXzK2XGnKhGAsnSxaePEj7r6ST?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 21 | 적격자 간 이전 | `transfer_units` | 성공 |  | 15,000 | 55,602 | [JdiXvEqL…gLxv](https://explorer.solana.com/tx/JdiXvEqLQRDpBPJemHxBzHEUp8MvTcCN7615J6WUYVaA5GELLbVC1oFyJhZZUtoC1GjUkQoWdZcVGrgCznDgLxv?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 22 | 받는 쪽 한도 초과 이전 | `transfer_units` | 거절 | 받는 지갑의 1인 한도 30,000,000원 초과 (InvestorCapExceeded, 6003) | 15,000 | 33,439 | [3jkjpfcY…dDkn](https://explorer.solana.com/tx/3jkjpfcYgjBTkRfY3FTj9H2QVNSQRqLLxXHN8pbpuzXyNFtQP7hrRh6WT4XMqXCLEKVrppsp8zakcc3GQiCcdDkn?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 23 | 미적격 지갑 이전 | `transfer_units` | 거절 | 받는 지갑이 적격 투자자가 아님 (NotEligible, 6002) | 15,000 | 28,852 | [417YMadz…yc6B](https://explorer.solana.com/tx/417YMadzCidDdX5SSEQCe5t9qiVrtMZjbzXrq6B1hRjYTZUWuugk5JE5gkPtSSUt8fURNk8AdpwA7tZ1zxxAyc6B?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 24 | 승인된 적 없는 지갑 이전 | `transfer_units` | 거절 | 적격 승인을 받지 않은 지갑 (AccountNotInitialized, 3012) | 15,000 | 12,885 | [5wJhRPj3…Wcrx](https://explorer.solana.com/tx/5wJhRPj3xjZyD56m9JSkmpF4XBP5TgjW5DFe9ozSkmTev33yADVuLmRTkmfbaLqjoxLhFMZYqYmZMZzmiuEBWcrx?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 25 | 자기 자신에게 이전 | `transfer_units` | 거절 | 보내는 지갑과 받는 지갑이 같음 (SelfTransfer, 6030) | 15,000 | 28,891 | [fPtRpSro…cuuW](https://explorer.solana.com/tx/fPtRpSro11rDW5c3tarMBWQNShvYsTnDhju2ik2iJpRS8QSa1gBssVKMqYcWMsUPNMFyR5cPK8RxE7K1UpMcuuW?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 26 | 적격 해제 | `approve_investor` | 성공 |  | 10,000 | 44,058 | [28D5ruZ1…HrEn](https://explorer.solana.com/tx/28D5ruZ163hQF4Yho2qMewTGQ7Bm7kPRXoQCwpqbcD4b6FqRgGTwDELKLBw1geQNzREDbNgr3zq6p4cdmbyHHrEn?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 27 | 적격 해제된 지갑 이전 | `transfer_units` | 거절 | 받는 지갑이 적격 투자자가 아님 (NotEligible, 6002) | 15,000 | 33,352 | [89jfKKT9…s3JR](https://explorer.solana.com/tx/89jfKKT9ZfvqYu2AxP9Xc24nZsrcd6CBQRQQ5j1utEcJTf4BoEErGqgPzHqBPrJoehpUdt64VmAKRrYVaKhs3JR?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 28 | 적격 승인 | `approve_investor` | 성공 |  | 10,000 | 44,057 | [2rLtby6u…Nsh3](https://explorer.solana.com/tx/2rLtby6uuqGFnTw2JkhhCxBNR1WqrW5HH87US39Kohn6pmf1Hr1jaeCVocCq9taPP4DrNmYYFpRynNu8WpRNsh3?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 29 | 지갑 직접 전송 | `transfer_checked` | 거절 | 동결된 계정에서는 직접 이전할 수 없음 (AccountFrozen, 17) | 10,000 | 10,584 | [3kdwapm4…akH5](https://explorer.solana.com/tx/3kdwapm4GjBAhf2YdTgAspF6aowzZYejzkaH5Y7kRUFHukZe4GRavXeExNeQoYoPzHctYFk2sLh9Go7YKpWakH5?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 30 | 총량 대사(일치) | `reconcile_supply` | 성공 |  | 10,000 | 15,031 | [611L4P2K…vWtU](https://explorer.solana.com/tx/611L4P2KigPoxeM49RqbKg193Myb7ZbshqBC5KhAHSD3LuP9BbqARwC7Mn1UdBW3ZkM3AEM8Sjxzha6k7XpKvWtU?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 31 | 총량 대사(불일치) | `reconcile_supply` | 성공 |  | 10,000 | 15,030 | [443adEGB…jG9U](https://explorer.solana.com/tx/443adEGBdXSY1zFsLjQFDZNFDaTLst5ZfiXQsTtFyAY5EY1tRLvGqc63js1DEvc5AVbY4PcnqcyfVv6DarhkjG9U?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |

<p>표 2. 단계별 트랜잭션</p>

## 2. 항차 1건의 산정·정산 비용

대상은 IMO 9900014의 1항차이며 지급액은 19,787,637원이다.

| 명령 | 수수료(lamports) | 연산량(CU) | 탐색기 |
|---|---|---|---|
| `verify_voyage`(절감량 산정) | 10,000 | 48,381 | [링크](https://explorer.solana.com/tx/gq9nwpmRCjeQqUxW6s5amYc6QoZR2sMxHzA1UJstVWYFU2pLyPRThcQrUh2Fg74nPMm9BBUGhG19FoAqjGZ4dam?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| `settle_voyage`(분배) | 10,000 | 114,588 | [링크](https://explorer.solana.com/tx/3QCSj4RjpSdJNzdPxNWBR6VEMaLaxN2FaFbUSPbRJZB24hDGxazeiPbFPxt9K9k7h3pHXvUAaJ2vV3Tc9QXeRjaW?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 합계 | 20,000 (0.000020 SOL) | 162,969 | |

<p>표 3. 산정과 정산의 수수료 합</p>

운항보고 제출(`submit_voyage`)은 수수료 10,000 lamports, 연산량 55,747 CU이고 항차 계정의 임대료가 따로 든다.
