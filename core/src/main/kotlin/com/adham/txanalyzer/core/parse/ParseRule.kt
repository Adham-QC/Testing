package com.adham.txanalyzer.core.parse

import com.adham.txanalyzer.core.model.Direction

/**
 * One declarative recipe for reading a transaction out of an SMS body.
 *
 * A rule is deliberately small: it locates the **amount** and asserts the **direction**.
 * Card number, closing balance and merchant are pulled from the message separately by the
 * shared extractors, so supporting a new bank phrasing means appending one rule rather
 * than writing new parsing code.
 *
 * @param id stable identifier, stored on every parsed transaction so you can tell which
 *   rule produced a given row (and find the culprit when one misfires).
 * @param bank human-readable label for grouping rules in the source and in diagnostics.
 * @param direction the direction this rule asserts when it matches.
 * @param bodyPattern regex over the normalised body. **Must** define a named group
 *   `amount`; may define a named group `currency`.
 * @param senderPattern optional constraint on the SMS sender id. Null matches any sender.
 * @param priority higher wins. Rules are tried in descending priority, first match returns.
 */
data class ParseRule(
    val id: String,
    val bank: String,
    val direction: Direction,
    val bodyPattern: Regex,
    val senderPattern: Regex? = null,
    val priority: Int = 0,
) {
    init {
        require(id.isNotBlank()) { "ParseRule id must not be blank" }
        require(bodyPattern.pattern.contains("(?<$AMOUNT_GROUP>")) {
            "ParseRule '$id' must define a named group '$AMOUNT_GROUP'"
        }
    }

    companion object {
        const val AMOUNT_GROUP: String = "amount"
        const val CURRENCY_GROUP: String = "currency"
    }
}
