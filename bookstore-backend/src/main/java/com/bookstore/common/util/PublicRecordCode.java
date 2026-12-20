package com.bookstore.common.util;

import java.math.BigInteger;
import java.util.Locale;

/**
 * Stable numeric display codes. These are reversible identifiers, not secrets
 * or authorization tokens. Database IDs and all foreign keys are unchanged.
 */
public final class PublicRecordCode {
    private static final BigInteger MOD = BigInteger.TEN.pow(11);
    private static final BigInteger MULTIPLIER = new BigInteger("73856093147");
    private static final BigInteger INVERSE = MULTIPLIER.modInverse(MOD);
    private static final BigInteger WIDE_MOD = BigInteger.TEN.pow(19);
    private static final BigInteger WIDE_INVERSE = MULTIPLIER.modInverse(WIDE_MOD);
    private static final BigInteger ORDER_OFFSET = new BigInteger("28416739583");
    private static final BigInteger CUSTOMER_OFFSET = new BigInteger("51938061271");
    private PublicRecordCode() {}

    public static String order(long id) { return encode(id, '6', ORDER_OFFSET); }
    public static String customer(long id) { return encode(id, '8', CUSTOMER_OFFSET); }

    private static String encode(long id, char prefix, BigInteger offset) {
        if (id <= 0) throw new IllegalArgumentException("Record ID must be positive");
        // Reserve a separate length for IDs outside the normal 11-digit domain.
        boolean wide = id >= MOD.longValueExact();
        BigInteger mixed = BigInteger.valueOf(id).multiply(MULTIPLIER).add(offset).mod(wide ? WIDE_MOD : MOD);
        return prefix + String.format(Locale.ROOT, wide ? "%019d" : "%011d", mixed);
    }

    public static boolean isPublicCode(String value) {
        return value != null && value.matches("[68](?:[0-9]{11}|[0-9]{19})");
    }

    public static Long orderId(String value) { return decode(value, '6', ORDER_OFFSET); }
    public static Long customerId(String value) { return decode(value, '8', CUSTOMER_OFFSET); }

    private static Long decode(String value, char prefix, BigInteger offset) {
        if (!isPublicCode(value) || value.charAt(0) != prefix) return null;
        try {
            boolean wide = value.length() == 20;
            long id = new BigInteger(value.substring(1)).subtract(offset)
                    .multiply(wide ? WIDE_INVERSE : INVERSE).mod(wide ? WIDE_MOD : MOD).longValueExact();
            return id > 0 && encode(id, prefix, offset).equals(value) ? id : null;
        } catch (NumberFormatException | ArithmeticException ex) {
            return null;
        }
    }

    /** Legacy search by positive internal ID, optionally prefixed with #. */
    public static Long legacyId(String value) {
        String digits = value.startsWith("#") ? value.substring(1) : value;
        if (!digits.matches("[0-9]{1,19}")) return null;
        try {
            long id = Long.parseLong(digits);
            return id > 0 ? id : null;
        } catch (NumberFormatException ex) {
            return null;
        }
    }
}
