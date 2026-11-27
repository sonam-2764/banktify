import { transactionModel } from "../models/transaction.model";
import ledgerModel from "../models/ledger.model";
import { request } from "express";
import accountModel from "../models/account.model.js"
import {
    sendRegisterationEmail,
    sendTransactionEmail,
    sendTransactionFailureEmail,
} from "../services/email.service.js";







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



async function createTransaction ( req, res){
    const {fromAccount, toAccount, amount, idempotencyKey} = req.body;
    if(!fromAccount || !toAccount || !amount || !idempotencyKey){
       return res.status(400).json({
            message:"fromAccount,toAccount, amount, idempotencyKey are required";
        })
    }



    const fromUserAccount = await accountModel.findOne({
            _id: fromAccount
    })


    const toUserAccount = await accountModel.findOne({
        _id:toAccount
    })

    if(!fromUserAccount || !toAccount){
        return res.status(400).json({
            message: "Invalid fromAccount or toAccount"
        })
    }
}