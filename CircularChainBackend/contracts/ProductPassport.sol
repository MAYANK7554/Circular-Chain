// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title ProductPassport
 * @notice On-chain "digital product passport" for returned products.
 *
 * Custody model: the CircularChain backend wallet deploys this contract and is
 * its owner. Each registered product is minted as an ERC-721 token held by the
 * contract owner. Ownership inside the app is tracked by email address, so the
 * contract never stores email addresses in clear text: custody changes are
 * recorded as keccak256 hashes of the (lower-cased) email, which anyone holding
 * the email can verify but nobody can reverse.
 */
contract ProductPassport is ERC721, Ownable {
    struct ProductInfo {
        string productID;
        string status; // e.g. "Like New", "Needs Refurbishment"
        uint256 returnTimestamp;
        bytes32 custodianHash; // keccak256(lowercase email) of the current custodian
        uint256 lastUpdated;
    }

    mapping(uint256 => ProductInfo) public productData;

    uint256 private _nextTokenId;

    event PassportMinted(uint256 indexed tokenId, string productID, bytes32 custodianHash);
    event StatusUpdated(uint256 indexed tokenId, string status);
    event CustodyTransferred(uint256 indexed tokenId, bytes32 indexed fromHash, bytes32 indexed toHash);

    constructor() ERC721("CircularChainPassport", "CCP") Ownable(msg.sender) {}

    /// @notice Backwards-compatible mint without a custodian hash.
    function mintPassport(string memory _productID) public onlyOwner returns (uint256) {
        return mintPassportFor(_productID, bytes32(0));
    }

    /// @notice Mint a passport for a newly registered product.
    function mintPassportFor(string memory _productID, bytes32 _custodianHash)
        public
        onlyOwner
        returns (uint256)
    {
        require(bytes(_productID).length > 0, "ProductPassport: empty productID");

        uint256 newItemId = _nextTokenId;
        _nextTokenId++;

        _safeMint(owner(), newItemId);

        productData[newItemId] = ProductInfo({
            productID: _productID,
            status: "Returned - Pending Inspection",
            returnTimestamp: block.timestamp,
            custodianHash: _custodianHash,
            lastUpdated: block.timestamp
        });

        emit PassportMinted(newItemId, _productID, _custodianHash);
        return newItemId;
    }

    /// @notice Update the inspection status of a product.
    function updateStatus(uint256 _tokenId, string memory _newStatus) public onlyOwner {
        _requireOwned(_tokenId);
        require(bytes(_newStatus).length > 0, "ProductPassport: empty status");
        productData[_tokenId].status = _newStatus;
        productData[_tokenId].lastUpdated = block.timestamp;
        emit StatusUpdated(_tokenId, _newStatus);
    }

    /// @notice Record a change of custodian (ownership inside CircularChain).
    function transferCustody(uint256 _tokenId, bytes32 _newCustodianHash) public onlyOwner {
        _requireOwned(_tokenId);
        require(_newCustodianHash != bytes32(0), "ProductPassport: empty custodian");
        bytes32 previous = productData[_tokenId].custodianHash;
        productData[_tokenId].custodianHash = _newCustodianHash;
        productData[_tokenId].lastUpdated = block.timestamp;
        emit CustodyTransferred(_tokenId, previous, _newCustodianHash);
    }

    /// @notice Number of passports minted so far.
    function totalMinted() external view returns (uint256) {
        return _nextTokenId;
    }
}
