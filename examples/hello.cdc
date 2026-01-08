// HelloWorld contract
access(all) contract HelloWorld {

    access(all) let greeting: String

    init() {
        self.greeting = "Hello, World!"
    }

    access(all) fun hello(): String {
        return self.greeting
    }
}

// Simple function
access(all) fun main(): Int {
    let x = 42
    let y: String = "hello"

    if x > 10 {
        return x * 2
    } else {
        return x
    }
}

// Resource example
access(all) resource Vault {
    access(all) var balance: UFix64

    init(balance: UFix64) {
        self.balance = balance
    }

    access(all) fun withdraw(amount: UFix64): @Vault {
        self.balance = self.balance - amount
        return <- create Vault(balance: amount)
    }

    access(all) fun deposit(from: @Vault) {
        self.balance = self.balance + from.balance
        destroy from
    }
}

// Transaction example
transaction(amount: UFix64) {
    let vault: @Vault

    prepare(signer: &Account) {
        self.vault <- signer.storage.load<@Vault>(from: /storage/vault)!
    }

    execute {
        destroy self.vault
    }
}

// Interface example
access(all) resource interface Provider {
    access(all) fun withdraw(amount: UFix64): @Vault
}

// Entitlement example
access(all) entitlement Withdraw

access(all) entitlement mapping AccountMapping {
    Withdraw -> Withdraw
}
