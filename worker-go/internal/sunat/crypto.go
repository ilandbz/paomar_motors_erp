package sunat

import (
	"crypto/aes"
	"crypto/cipher"
	"errors"
)

var (
	ErrInvalidKeyLength  = errors.New("CDT master key must be exactly 32 bytes (AES-256)")
	ErrInvalidCiphertext = errors.New("encrypted CDT payload is too short or corrupted")
)

// DecryptEphemeral decrypts an AES-256-GCM encrypted CDT (.pfx) payload into RAM.
// Callers MUST invoke Zeroize on the returned slice immediately after signing.
func DecryptEphemeral(masterKey, nonceAndCiphertext []byte) ([]byte, error) {
	if len(masterKey) != 32 {
		return nil, ErrInvalidKeyLength
	}
	block, err := aes.NewCipher(masterKey)
	if err != nil {
		return nil, err
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return nil, err
	}
	nonceSize := gcm.NonceSize()
	if len(nonceAndCiphertext) <= nonceSize {
		return nil, ErrInvalidCiphertext
	}
	nonce := nonceAndCiphertext[:nonceSize]
	ciphertext := nonceAndCiphertext[nonceSize:]
	return gcm.Open(nil, nonce, ciphertext, nil)
}

// Zeroize overwrites sensitive byte slices (CDT .pfx, SOL passwords) with zeros in RAM.
func Zeroize(b []byte) {
	for i := range b {
		b[i] = 0
	}
}
