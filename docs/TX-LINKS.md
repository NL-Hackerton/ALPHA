# 트랜잭션 링크 표

이 문서는 `scripts/tx-links.ts`가 `scripts/e2e.ts`의 실행 기록으로 만든 생성물이다. 직접 고치지 않는다.

| 항목 | 값 |
|---|---|
| 클러스터 | Solana devnet |
| 프로그램 | `AZqaZWK4qHdZume7GsxDLTVqXMCr2VbCqyPJoa2Tjfen` |
| 풀 | [11840229966746308250](https://explorer.solana.com/address/F4QQ9LQjCQHMk36XBgM5cDKAMWYXT3Pg5JG21jWQtisk?cluster=devnet) |
| 실행 시각(UTC) | 2026-12-08T00:50:09.822Z |
| 트랜잭션 | 50건(성공 40건, 거절 10건) |
| 세션 생성 시간 | 9.6초(트랜잭션 9건) |
| 세션 하나의 비용 | 0.015156 SOL(수수료와 계정 임대료, 릴레이어 부담) |
| 항차 1건 흐름의 비용 | 0.017317 SOL(세션 생성과 거절 시연 포함) |
| 세션 완주 비용 | 0.030394 SOL(항차 전부 제출·검증·정산, 청구 2회, 미승인 지갑 승인까지) |

<p>표 1. 실행 개요</p>

## 1. 단계별 트랜잭션

거절된 트랜잭션도 사전 시뮬레이션 없이 보내 서명이 체인에 남는다. 수수료 단위는 lamports, 연산량 단위는 CU다.

| # | 단계 | 명령 | 결과 | 오류 사유 | 수수료 | 연산량 | 탐색기 |
|---|---|---|---|---|---|---|---|
| 1 | 세션 생성 | `create_pool` | 성공 |  | 10,000 | 87,052 | [GnKfTD85…U3qg](https://explorer.solana.com/tx/GnKfTD85UsWKkVKBgC962dqvU5Hxj8aeqaMsuisNfDZ632P7oRMZfLK64kXfS99Mmce3xjrEQYVLPe6XzU7U3qg?cluster=devnet) |
| 2 | 세션 생성 | `mint_to` | 성공 |  | 10,000 | 36,489 | [4MmMXP2n…GNvW](https://explorer.solana.com/tx/4MmMXP2n9VsmRddTfWHGoL38a9o4wyAsf9NgsVdLT8cvQVV9WdN7YioKt26cVvpAaYv2JbJj2VZ9Tvrin1LuGNvW?cluster=devnet) |
| 3 | 세션 생성 | `register_vessel` | 성공 |  | 10,000 | 47,448 | [5PBmh3Ci…9QoS](https://explorer.solana.com/tx/5PBmh3Ci1EYvKFX3hGUhyGJQTzj7e5egdMYWyJB5dzDbJcbcnkYDXWRpVvBfMXjYpfmdCSGiBMvajZam1WET9QoS?cluster=devnet) |
| 4 | 세션 생성 | `register_vessel` | 성공 |  | 10,000 | 47,448 | [n3EuiavV…cvgA](https://explorer.solana.com/tx/n3EuiavVZJDozyw9NAbp8WWeWugHLJWJLEqdYxSzkfS5CU9FJXQm21cam7WQKwWrB4MMCjfzb2r5hgY7auhcvgA?cluster=devnet) |
| 5 | 세션 생성 | `register_vessel` | 성공 |  | 10,000 | 48,948 | [4kxhT3o2…NaMJ](https://explorer.solana.com/tx/4kxhT3o2jXUkno5rcEpKVTRjPt3wB7W8y19qhyxSBckzjheDaKr1Rjp153rjF8XWESXmdzHHGy9YhBhAy4i3NaMJ?cluster=devnet) |
| 6 | 세션 생성 | `approve_investor` | 성공 |  | 10,000 | 54,501 | [3fi9vtdQ…s1zE](https://explorer.solana.com/tx/3fi9vtdQViuvSULNjG2GkLJ3Ba94PjNZKPBRbmFMr9zVtJKDszYYsKDRanrWuRozRWj1cARFopez1x5FQR23s1zE?cluster=devnet) |
| 7 | 세션 생성 | `approve_investor` | 성공 |  | 10,000 | 66,504 | [46rgM1T7…NSdw](https://explorer.solana.com/tx/46rgM1T7ZK99uoKftNZgkG4rbBmndCSaTevKTpXMurGK5941WoWP7WYaJNcCr5nNFmBDmTrXibEPcL2VGLa1NSdw?cluster=devnet) |
| 8 | 세션 생성 | `subscribe` | 성공 |  | 15,000 | 101,865 | [fEZeVkM5…nkce](https://explorer.solana.com/tx/fEZeVkM57gTHxqpxRt1oM3PM4P1VHAB2Upc3fn2uxJabr8GvPYHB5Yg37MeGVzdNXQo7KiuqY4gFqNf7LhKnkce?cluster=devnet) |
| 9 | 세션 생성 | `subscribe` | 성공 |  | 15,000 | 95,921 | [54amaSi3…V6zV](https://explorer.solana.com/tx/54amaSi3dMm3CnJey3rGC7ribJjKMBqHQJ9rD3sZoSRx3YagaX3radmebcbFqxgwFrhSoxih5cSwJL3Pt92EV6zV?cluster=devnet) |
| 10 | 청약 | `subscribe` | 성공 |  | 15,000 | 49,073 | [2SEs26b1…LSjF](https://explorer.solana.com/tx/2SEs26b1LyjBUuHKBTx9iMRjkjrTrQpANjUm7bdaYpzsFgtLPqNkprA5U47QDrXMn31feAu9vdPVdF9joHkKLSjF?cluster=devnet) |
| 11 | 한도 초과 청약 | `subscribe` | 거절 | 1인 한도 30,000,000원 초과 (InvestorCapExceeded, 6003) | 15,000 | 31,962 | [4raCwir8…p2ZN](https://explorer.solana.com/tx/4raCwir8SYh4hsDnRWWw8GUxnuSESBtnkZAtj1ubgQBVksrwvajWZn2Mmat5eA4oDAGGe3m3hwvViCDCt69Qp2ZN?cluster=devnet) |
| 12 | 풀 활성화 | `activate_pool` | 성공 |  | 10,000 | 20,419 | [4sv9CGVH…zUBW](https://explorer.solana.com/tx/4sv9CGVHUZYSpTbQ4MRz9gLZ36W3Ui7R1dNZseeVSssbwwXsdDJRJrsjEoBQ3HPtmHbB81wAWrgLJdT6FQfgzUBW?cluster=devnet) |
| 13 | 순서가 어긋난 운항보고 제출 | `submit_voyage` | 거절 | 항차 번호가 다음 순번이 아님(앞 항차를 먼저 제출해야 함) (InvalidVoyageNumber, 6020) | 10,000 | 41,626 | [K9oMDcXL…L2no](https://explorer.solana.com/tx/K9oMDcXLrqvdsef6TuCCkroEQfaCKrmd48ubuatGuSJmWkWcvraNcNpnHe9w3R2bA8aRZT2q4MTZPjQnA9WL2no?cluster=devnet) |
| 14 | 운항보고 제출 | `submit_voyage` | 성공 |  | 10,000 | 56,334 | [4YVL96Ad…XWyc](https://explorer.solana.com/tx/4YVL96Ad5n1yWL8BkD4i6deJKa48NKNb6Yyf3ct6biBUguxxPHyfBcguemVKsUZ9zUGX3xdRzfUKPVYrVUFYXWyc?cluster=devnet) |
| 15 | 미검증 항차 정산 | `settle_voyage` | 거절 | 검증되지 않은 항차 (VoyageNotVerified, 6008) | 10,000 | 64,119 | [2k48LEFe…23mn](https://explorer.solana.com/tx/2k48LEFe9LovbQAVdGZd9FjNtHQ1GhaMqyHEXrFoLkTXk3SC3mMMrhSqhUGYAK4fKoav9ULGzNs2iJSEfqcS23mn?cluster=devnet) |
| 16 | 검증 승인 | `verify_voyage` | 성공 |  | 10,000 | 48,534 | [4rGGmpuE…3wPc](https://explorer.solana.com/tx/4rGGmpuEmqNjQzkK4jaeBDrvWBwg7mQ7EwxuHyKomtmSMX7iiyfUAR7LWRAo3abJWf6qC6emNshiLaCEJuGs3wPc?cluster=devnet) |
| 17 | 정산 | `settle_voyage` | 성공 |  | 10,000 | 88,848 | [5xwzbPG3…e2ko](https://explorer.solana.com/tx/5xwzbPG3e8gtnVSj4zLnNWCkEtgmVp99jbmDwhPTZ1DceZ19SspfN3FQEFJXF2ytjXiyvZKd1RmKpDGEMDte2ko?cluster=devnet) |
| 18 | 분배금 청구 | `claim` | 성공 |  | 10,000 | 24,797 | [3Re9KiSz…FUwf](https://explorer.solana.com/tx/3Re9KiSzts5rBC6twhudHwtx1YSePjWsKENjJHet5SR8Tf8PbdJNWDAepJwLEE36bK7ZiJ2tqZ9uPrmXvfSaFUwf?cluster=devnet) |
| 19 | 청구액 없는 청구 | `claim` | 거절 | 청구할 분배금이 없음 (NothingToClaim, 6010) | 10,000 | 22,482 | [5KtBCmuz…mq4p](https://explorer.solana.com/tx/5KtBCmuzttdmejtoFh29xvdm4ANRWTqkrcC6HW1u8gMBVgD2BHqWiBALgdo6RfV9odkKz4i6u2WhcsM5tYhNmq4p?cluster=devnet) |
| 20 | 적격자 간 이전 | `transfer_units` | 성공 |  | 15,000 | 53,464 | [3mgMbWCL…4TdH](https://explorer.solana.com/tx/3mgMbWCLC83pxrHiYZjU4K6k6p76xQ6N7feupcCpDdMp3qt7X9DRSewnXWrWaR3j6agkUseBD2HkuDDGQwWA4TdH?cluster=devnet) |
| 21 | 받는 쪽 한도 초과 이전 | `transfer_units` | 거절 | 받는 지갑의 1인 한도 30,000,000원 초과 (InvestorCapExceeded, 6003) | 15,000 | 30,052 | [Ax8rsopa…UDPL](https://explorer.solana.com/tx/Ax8rsopaBtGsuvyJkU9PwC99NxeSi3UjFBHQd5DcuXUF3ByjWMDLs9LwW5uUnbkZqmHVnRK2LHS1Hj24aZvUDPL?cluster=devnet) |
| 22 | 미적격 지갑 이전 | `transfer_units` | 거절 | 받는 지갑이 적격 투자자가 아님 (NotEligible, 6002) | 15,000 | 34,474 | [5gx7tq4J…KTqd](https://explorer.solana.com/tx/5gx7tq4J3UZhgpFdX3Doo4TNkqtniqQ1gEMUtd5i2UFDFQAUxtX7qCiUe9ja4SotHXduXLyn2JNZNFYgugXJKTqd?cluster=devnet) |
| 23 | 승인된 적 없는 지갑 이전 | `transfer_units` | 거절 | 적격 승인을 받지 않은 지갑 (AccountNotInitialized, 3012) | 15,000 | 12,626 | [61YNGHY9…tQsX](https://explorer.solana.com/tx/61YNGHY91VHf9dS6uDwWf3RcFSZHVEMZ1yZxqcRBWkBDu7RUYvZBX6z72HDU4DyJCKUgqhgCBwbFgmN148n1tQsX?cluster=devnet) |
| 24 | 자기 자신에게 이전 | `transfer_units` | 거절 | 보내는 지갑과 받는 지갑이 같음 (SelfTransfer, 6030) | 15,000 | 31,599 | [5UdnxHQ6…tmbq](https://explorer.solana.com/tx/5UdnxHQ6v5DkBMN2GMLxNSy4gafEpAdrJrH2E8F4wSb6eMLx47bzE1uShM3dxQ8rtNsso7Jh95fwSD6r5csHtmbq?cluster=devnet) |
| 25 | 적격 해제 | `approve_investor` | 성공 |  | 10,000 | 29,713 | [i5dPZRUb…kJAW](https://explorer.solana.com/tx/i5dPZRUb56M8d4PeSYQaFg4XniynCkn8dVwKocH1EVrKQrT1zKnZdZvVZJHbF82ceHTNV4WdnEJq2YGLxfDkJAW?cluster=devnet) |
| 26 | 적격 해제된 지갑 이전 | `transfer_units` | 거절 | 받는 지갑이 적격 투자자가 아님 (NotEligible, 6002) | 15,000 | 29,974 | [5LqsmfZp…aXSK](https://explorer.solana.com/tx/5LqsmfZps8aW11bySx2sFcAeHmdJeLP9naccLhqVcy4mxFqk9aMbYdmR9E761WmtUVkaW41arCdDDfP12NwgaXSK?cluster=devnet) |
| 27 | 적격 승인 | `approve_investor` | 성공 |  | 10,000 | 29,712 | [3duo7CL4…rCeS](https://explorer.solana.com/tx/3duo7CL43vshguoyG7Bq1dv5fqDNQ1KsSYSA4P9bLDj4AhbcfL2jFMeKCx8eMzP2PvMgvHNXp8yVsNkozs81rCeS?cluster=devnet) |
| 28 | 지갑 직접 전송 | `transfer_checked` | 거절 | 동결된 계정에서는 직접 이전할 수 없음 (AccountFrozen, 17) | 10,000 | 6,219 | [4NBwPXrz…PdzE](https://explorer.solana.com/tx/4NBwPXrzVr5CqDxmfyBBTMtncn12fhE55Jbjh7dqd7CFADBCzV1oY6C3QPcUbJcumnoyf2zZZrfSBHjeMnetPdzE?cluster=devnet) |
| 29 | 총량 대사(일치) | `reconcile_supply` | 성공 |  | 10,000 | 14,563 | [21E2f9Dc…udHQ](https://explorer.solana.com/tx/21E2f9DcVdpwoWP6cwSr3XRZBALa57ymLm1eH6dQxVp7Rhf2YqDATACUqXLVnCnW8dRBJRzSCDVNqHxnBgWMudHQ?cluster=devnet) |
| 30 | 총량 대사(불일치) | `reconcile_supply` | 성공 |  | 10,000 | 14,562 | [3QtrptLJ…9ixN](https://explorer.solana.com/tx/3QtrptLJrAyU8WMeALyH4VWL9piTMoBZ99LPbDYJQnhDc1xzrKJPXFtZCruiSbthWZWgPDBKH8ufsn7ZHbpT9ixN?cluster=devnet) |
| 31 | 9900014-2 운항보고 제출 | `submit_voyage` | 성공 |  | 10,000 | 51,628 | [5Y2xAprN…xsXK](https://explorer.solana.com/tx/5Y2xAprNPTqXdMpRA2ZnM2iawBmRJ1sb6SRwyrDifNmyEJVotBrzDDyxZwBFF3hcmFyxUxCEgnw9k7qCZhKexsXK?cluster=devnet) |
| 32 | 9900014-2 검증 승인 | `verify_voyage` | 성공 |  | 10,000 | 43,018 | [4QrPnGwu…pbrx](https://explorer.solana.com/tx/4QrPnGwuWSpPqs5fQeAvnYPZkq4wAHjhygHB3PiJ6o7yDNgrzH1CEVEXfU3FYCvNYH9Ge264WaWNeXqWA7QLpbrx?cluster=devnet) |
| 33 | 9900014-2 정산 | `settle_voyage` | 성공 |  | 10,000 | 85,165 | [3GbRQ5jL…RpWQ](https://explorer.solana.com/tx/3GbRQ5jL2Cka3MD7ZehPPKzgwjJMyre3ZtK2tayL7GZ2wWh2UHEvKBcxtzSuihu5Uv6inGKKRnXoEfF733roRpWQ?cluster=devnet) |
| 34 | 9900026-1 운항보고 제출 | `submit_voyage` | 성공 |  | 10,000 | 54,943 | [3fu2cpAC…DjhL](https://explorer.solana.com/tx/3fu2cpACAahPgbfNvddSPmwmjn7o5ZGvrhnMmNPUdiVYJrSrCEf6JwXzuMJQASiwJiRdiT2bUee6GKBWwSUqDjhL?cluster=devnet) |
| 35 | 9900026-1 검증 승인 | `verify_voyage` | 성공 |  | 10,000 | 39,415 | [34qDrMBi…7XXW](https://explorer.solana.com/tx/34qDrMBiMqwvaSBhc5DnENkzAbDGQ8KQsMJ1BbyVKqKqf2hE3eVLWgCnchBa6swDHfkKUcZmoviZq9k6uRo47XXW?cluster=devnet) |
| 36 | 9900026-1 정산 | `settle_voyage` | 성공 |  | 10,000 | 82,536 | [5ZwNcx1g…9CAu](https://explorer.solana.com/tx/5ZwNcx1gPgqeud6eRtJiwbmUyZn3i94wSXa9irvXoWEJjQmStcBGkK1DxeKqUU6LXBjxX1hWKNcdAfwPTCqM9CAu?cluster=devnet) |
| 37 | 9900026-2 운항보고 제출 | `submit_voyage` | 성공 |  | 10,000 | 50,904 | [393i7VBV…b7oL](https://explorer.solana.com/tx/393i7VBV6f5XDxPfaCQf8C7H7qGCssN2H8Wgauv8eJT9hL6ErbCknJeNymHBKLmynaCqSDzfYdPZuYG5qy2Db7oL?cluster=devnet) |
| 38 | 9900026-2 검증 승인 | `verify_voyage` | 성공 |  | 10,000 | 42,299 | [L1YJZodW…2XfY](https://explorer.solana.com/tx/L1YJZodWg59ajGHc4VnJaA4s8q72rwpSrXuHpZcSEAZ8Ekt5YAtdExgm6jjPJHmbkfGMp8J4XXhiVozx6Yn2XfY?cluster=devnet) |
| 39 | 9900026-2 정산 | `settle_voyage` | 성공 |  | 10,000 | 84,639 | [2npZmzSX…yZrN](https://explorer.solana.com/tx/2npZmzSXxcAAkgYTRi9RdCY5Uf29pHBCYSLPb4YD9y2KRRmm3PHA9dvRwMXACHL6RuncYpsvPLa8EeYm64LhyZrN?cluster=devnet) |
| 40 | 9900026-3 운항보고 제출 | `submit_voyage` | 성공 |  | 10,000 | 50,130 | [5ixDDdHR…8hyh](https://explorer.solana.com/tx/5ixDDdHRepP9N5PZ5qUBSXbdvWi8WyB2hgqrXAvCuzwHAkYXgpr44BYaaKF6JoFGZJaTMBrpeBbU457sW1U28hyh?cluster=devnet) |
| 41 | 9900026-3 검증 승인 | `verify_voyage` | 성공 |  | 10,000 | 43,161 | [rV2wXick…9Qpg](https://explorer.solana.com/tx/rV2wXickJYE6VfjbnXkzBFgJCo7sRSgowhXR6WRRMyVbaGSHYaXZJwdm1hsP55WLofd1nNW3eGeJz4wMAeP9Qpg?cluster=devnet) |
| 42 | 9900026-3 정산 | `settle_voyage` | 성공 |  | 10,000 | 73,566 | [4p8A35L4…Q7eL](https://explorer.solana.com/tx/4p8A35L4hSY5KyaKDTwbDxAauTVBWTzbrqPfBKnx1dTzZsoaSiVicZ7BZZe1recnMSuxsw6nrghsiCFZbELqQ7eL?cluster=devnet) |
| 43 | 9900038-1 운항보고 제출 | `submit_voyage` | 성공 |  | 10,000 | 55,326 | [5DBTXmZ8…LT5E](https://explorer.solana.com/tx/5DBTXmZ81sQFKHxHfC9DKXYxHmwiG3uMRJQkKkUAHPYhRqDPW7CWirCH1KbAw73XCAqm67kr8r4ur1dpXcJ2LT5E?cluster=devnet) |
| 44 | 9900038-1 검증 승인 | `verify_voyage` | 성공 |  | 10,000 | 47,699 | [56PH82FS…q4Wv](https://explorer.solana.com/tx/56PH82FSkGpvhy8NCTWXp2NC5RDkLAPn2kwXSXTfA5J4DkmHFSyTrX6AuPZiopSFpviubXPnuwZL9PPZaCGkq4Wv?cluster=devnet) |
| 45 | 9900038-1 정산 | `settle_voyage` | 성공 |  | 10,000 | 88,322 | [25oFarAy…RtYj](https://explorer.solana.com/tx/25oFarAyTxSUirBFoAJFCN9TCnr4QKagA7c7GCLD62icp6CHNLpGH5b711RVtHz4bSN86GRgVuBqo2qH1FKtRtYj?cluster=devnet) |
| 46 | 9900038-2 운항보고 제출 | `submit_voyage` | 성공 |  | 10,000 | 51,136 | [563arEbt…GYVr](https://explorer.solana.com/tx/563arEbtcPj8zbrnVhnfSqj7JWQ45fUBidqVwHA1wKyAiaq7puCxjgFXwVAY29hZxdb9qBfnuG9LWadL45oAGYVr?cluster=devnet) |
| 47 | 9900038-2 검증 승인 | `verify_voyage` | 성공 |  | 10,000 | 43,786 | [2tiu91WS…LP6f](https://explorer.solana.com/tx/2tiu91WSj2vRJQe36USC9pa83Vk5NdNBEDp63nmZuYP8MQ6kmkXND9Pxvduvuin5KnC9yy3cj6JxEPaCjoBpLP6f?cluster=devnet) |
| 48 | 9900038-2 정산 | `settle_voyage` | 성공 |  | 10,000 | 85,691 | [5WLbwUcQ…F7gr](https://explorer.solana.com/tx/5WLbwUcQ1yQsh49h54FJ9b5TZJ1UFovaUz8KktKow346WANa3Vdox9PyeGRN97LAJ71LMS4sjP6hfvYoXPZRF7gr?cluster=devnet) |
| 49 | 미승인 지갑 적격 승인 | `approve_investor` | 성공 |  | 10,000 | 57,501 | [45PZ4ajB…jXx7](https://explorer.solana.com/tx/45PZ4ajB6vMs3kknwfrYiS4ndkfQ7F4BC1bajJYzWn1c55BRvPjE3Wv3G6QXxD6xY7MY4cw5D373ffbEuH1DjXx7?cluster=devnet) |
| 50 | 분배금 청구(2차) | `claim` | 성공 |  | 10,000 | 24,797 | [eA2vPcgw…Qecu](https://explorer.solana.com/tx/eA2vPcgwMxVcfBBxE4KWifoZSbv1pLENPquN9G1n5HEh2cyeApqRTMV4ZokyREzB1uSPFb6qZEphroDgXLdQecu?cluster=devnet) |

<p>표 2. 단계별 트랜잭션</p>

## 2. 항차 1건의 산정·정산 비용

대상은 IMO 9900014의 1항차이며 지급액은 19,787,637원이다.

| 명령 | 수수료(lamports) | 연산량(CU) | 탐색기 |
|---|---|---|---|
| `verify_voyage`(절감량 산정) | 10,000 | 48,534 | [링크](https://explorer.solana.com/tx/4rGGmpuEmqNjQzkK4jaeBDrvWBwg7mQ7EwxuHyKomtmSMX7iiyfUAR7LWRAo3abJWf6qC6emNshiLaCEJuGs3wPc?cluster=devnet) |
| `settle_voyage`(분배) | 10,000 | 88,848 | [링크](https://explorer.solana.com/tx/5xwzbPG3e8gtnVSj4zLnNWCkEtgmVp99jbmDwhPTZ1DceZ19SspfN3FQEFJXF2ytjXiyvZKd1RmKpDGEMDte2ko?cluster=devnet) |
| 합계 | 20,000 (0.000020 SOL) | 137,382 | |

<p>표 3. 산정과 정산의 수수료 합</p>

운항보고 제출(`submit_voyage`)은 수수료 10,000 lamports, 연산량 56,334 CU이고 항차 계정의 임대료가 따로 든다.
