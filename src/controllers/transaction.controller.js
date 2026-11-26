import { transactionModel } from "../models/transaction.model";
import ledgerModel from "../models/ledger.model";
import { request } from "express";







//create new transaction
// the 10 step transfer flow:
// 1.validate request
// 2. validate idempotency Key
// 3.check account status
// 4.derieve sender balance from ledger
// 5. create transaction[pending]
// 6. create debit ledger entry
// 7. create credit ledger entry
// 8. mark transaction complete
// 9. commit mongodb session
//10.send email notification