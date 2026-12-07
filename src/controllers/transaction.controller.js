import { transactionModel } from "../models/transaction.model.js";
import ledgerModel from "../models/ledger.model.js";
import { accountModel } from "../models/account.model.js";
import mongoose from "mongoose";
import * as emailService from "../services/email.service.js";

//create new transaction
// the 10 step transfer flow:
// 1.validate request
// 2. validate idempotency Key(checks same payment 2 baar nhi ho jaye)
// 3.check account status
// 4.derieve sender balance from ledger
// 5. create transaction[pending]
// 6. create debit ledger entry
// 7. create credit ledger entry
// 8. mark transaction complete
// 9. commit mongodb session
//10.send email notification

const IDEMPOTENCY_RESPONSES = {
    COMPLETED: (transaction) => ({
        status: 200,
        body: { message: "Transaction already processed", transaction }
    }),
    PENDING: () => ({
        status: 200,
        body: { message: "Transaction is still processing" }
    }),
    FAILED: () => ({
        status: 500,
        body: { message: "Transaction failed, please try again later" }
    }),
    REVERSED: () => ({
        status: 500,
        body: { message: "Transaction was reversed, please retry" }
    })
};

/**
 * Checks if a transaction with the given idempotencyKey already exists and sends
 * the appropriate response. Returns true if handled, false otherwise.
 */
async function handleExistingIdempotencyKey(idempotencyKey, res) {
    const existing = await transactionModel.findOne({ idempotencyKey });
    if (!existing) {
        return false;
    }

    const responder = IDEMPOTENCY_RESPONSES[existing.status];
    if (responder) {
        const { status, body } = responder(existing);
        res.status(status).json(body);
        return true;
    }

    return false;
}

/**
 * Executes an atomic MongoDB session that creates a PENDING transaction,
 * records DEBIT/CREDIT ledger entries, and marks the transaction COMPLETED.
 */
async function executeLedgerTransfer({ fromAccount, toAccount, amount, idempotencyKey }) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
        const [transaction] = await transactionModel.create([{
            fromAccount,
            toAccount,
            amount,
            idempotencyKey,
            status: "PENDING"
        }], { session });

        await ledgerModel.create([{
            account: fromAccount,
            amount,
            transaction: transaction._id,
            type: "DEBIT"
        }], { session });



        // await (()=> {
        //     return new Promise((resolve) => setTimeout(resolve, 15* 1000));
        // })()

        await ledgerModel.create([{
            account: toAccount,
            amount,
            transaction: transaction._id,
            type: "CREDIT"
        }], { session });

        transaction.status = "COMPLETED";
        await transaction.save({ session });

        await session.commitTransaction();
        return transaction;
    } catch (error) {
        await session.abortTransaction();
        throw error;
    } finally {
        await session.endSession();
    }
}

async function createTransaction(req, res) {
    const { fromAccount, toAccount, amount, idempotencyKey } = req.body || {};
    if (!fromAccount || !toAccount || !amount || !idempotencyKey) {
        return res.status(400).json({
            message: "fromAccount, toAccount, amount, idempotencyKey are required"
        });
    }

    //VALIDATE REQUEST
    const fromUserAccount = await accountModel.findOne({ _id: fromAccount });
    const toUserAccount = await accountModel.findOne({ _id: toAccount });

    if (!fromUserAccount || !toUserAccount) {
        return res.status(400).json({
            message: "Invalid fromAccount or toAccount"
        });
    }

    //VALIDATE IDEMPOTENCY KEY
    if (await handleExistingIdempotencyKey(idempotencyKey, res)) {
        return;
    }

    //CHECK ACCOUNT STATUS
    if (fromUserAccount.status !== "ACTIVE" || toUserAccount.status !== "ACTIVE") {
        return res.status(400).json({
            message: "Both fromAccount and toAccount must be ACTIVE to process transaction"
        });
    }

    //DERIVE SENDER BALANCE FROM LEDGER
    const balance = await fromUserAccount.getBalance();

    if (balance < amount) {
        return res.status(400).json({
            message: `Insufficient balance in fromAccount. Current balance is ${balance}. Requested amount is ${amount}`
        });
    }

    //CREATE TRANSACTION (steps 5-9)
    try {
        const transaction = await executeLedgerTransfer({
            fromAccount,
            toAccount,
            amount,
            idempotencyKey
        });

        //SENDING EMAIL NOTIFICATION
        await emailService.sendTransactionEmail(req.user.email, req.user.name, amount, toAccount);

        return res.status(201).json({
            message: "Transaction completed successfully",
            transaction
        });
    } catch (error) {
        return res.status(500).json({
            message: "Transaction failed",
            error: error.message
        });
    }
}

/**
 * Grants initial funds from the authenticated system user's account to a target account.
 */
export async function createInitialFundsTransaction(req, res) {
    const { toAccount, amount, idempotencyKey } = req.body || {};
    if (!toAccount || !amount || !idempotencyKey) {
        return res.status(400).json({
            message: "toAccount, amount and idempotencyKey are required"
        });
    }

    const toUserAccount = await accountModel.findOne({ _id: toAccount });
    if (!toUserAccount) {
        return res.status(400).json({
            message: "Invalid toAccount"
        });
    }

    const fromUserAccount = await accountModel.findOne({ user: req.user._id });
    if (!fromUserAccount) {
        return res.status(400).json({
            message: "System user account not found"
        });
    }

    if (await handleExistingIdempotencyKey(idempotencyKey, res)) {
        return;
    }

    if (fromUserAccount.status !== "ACTIVE" || toUserAccount.status !== "ACTIVE") {
        return res.status(400).json({
            message: "Both fromAccount and toAccount must be ACTIVE to process transaction"
        });
    }

    try {
        const transaction = await executeLedgerTransfer({
            fromAccount: fromUserAccount._id,
            toAccount: toUserAccount._id,
            amount,
            idempotencyKey
        });

        return res.status(201).json({
            message: "Initial funds transaction completed successfully",
            transaction
        });
    } catch (error) {
        return res.status(500).json({
            message: "Initial funds transaction failed",
            error: error.message
        });
    }
}

export default createTransaction;
