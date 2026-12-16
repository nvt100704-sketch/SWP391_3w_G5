package com.bookstore.order;

import java.math.BigInteger;
import java.util.Locale;

/** Stable public display/search code. Not an authentication credential or database ID. */
public final class OrderCode {
    private static final long MOD = 1_000_000_000_000L;
    private static final long MULTIPLIER = 104729L;
    private static final long OFFSET = 602913451987L;
    private static final BigInteger MODULUS = BigInteger.valueOf(MOD);
    private static final BigInteger INVERSE = BigInteger.valueOf(MULTIPLIER).modInverse(MODULUS);
    private OrderCode() {}

    public static String of(long id) {
        if (id <= 0) throw new IllegalArgumentException("Invalid order ID");
        if (id >= MOD) return "99" + String.format(Locale.ROOT, "%019d", id);
        return String.format(Locale.ROOT, "%012d", (id * MULTIPLIER + OFFSET) % MOD);
    }

    public static Long findId(String input) {
        String code = input.startsWith("#") ? input.substring(1) : input;
        try {
            long id;
            if (code.matches("[0-9]{12}")) {
                id = BigInteger.valueOf(Long.parseLong(code) - OFFSET)
                        .multiply(INVERSE).mod(MODULUS).longValueExact();
            } else if (code.matches("99[0-9]{19}")) {
                id = Long.parseLong(code.substring(2));
            } else {
                // Legacy short numeric IDs remain searchable.
                return code.matches("[1-9][0-9]{0,10}") ? Long.parseLong(code) : null;
            }
            return id > 0 && of(id).equals(code) ? id : null;
        } catch (NumberFormatException ex) {
            return null;
        }
    }
}
