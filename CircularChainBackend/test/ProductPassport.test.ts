import { expect } from "chai";
import { ethers } from "hardhat";

const hashEmail = (email: string) => ethers.keccak256(ethers.toUtf8Bytes(email.trim().toLowerCase()));

describe("ProductPassport", function () {
  async function deployPassportFixture() {
    const [owner, otherAccount] = await ethers.getSigners();
    const ProductPassport = await ethers.getContractFactory("ProductPassport");
    const passport = await ProductPassport.deploy();
    return { passport, owner, otherAccount };
  }

  it("mints a new passport and assigns it the correct data", async function () {
    const { passport, owner } = await deployPassportFixture();
    const productSku = "WM-12345";

    await expect(passport.mintPassport(productSku))
      .to.emit(passport, "PassportMinted")
      .withArgs(0, productSku, ethers.ZeroHash);

    const tokenData = await passport.productData(0);
    expect(await passport.ownerOf(0)).to.equal(owner.address);
    expect(tokenData.productID).to.equal(productSku);
    expect(tokenData.status).to.equal("Returned - Pending Inspection");
    expect(await passport.totalMinted()).to.equal(1n);
  });

  it("mints with a custodian hash", async function () {
    const { passport } = await deployPassportFixture();
    const h = hashEmail("Alice@Example.com");
    await expect(passport.mintPassportFor("SKU-1", h)).to.emit(passport, "PassportMinted").withArgs(0, "SKU-1", h);
    expect((await passport.productData(0)).custodianHash).to.equal(h);
  });

  it("rejects an empty productID", async function () {
    const { passport } = await deployPassportFixture();
    await expect(passport.mintPassport("")).to.be.revertedWith("ProductPassport: empty productID");
  });

  it("allows the owner to update the status and emits an event", async function () {
    const { passport } = await deployPassportFixture();
    await passport.mintPassport("WM-12345");

    await expect(passport.updateStatus(0, "Like New")).to.emit(passport, "StatusUpdated").withArgs(0, "Like New");
    expect((await passport.productData(0)).status).to.equal("Like New");
  });

  it("reverts status updates for tokens that do not exist", async function () {
    const { passport } = await deployPassportFixture();
    await expect(passport.updateStatus(42, "Like New")).to.be.revertedWithCustomError(
      passport,
      "ERC721NonexistentToken"
    );
  });

  it("records custody transfers as email hashes", async function () {
    const { passport } = await deployPassportFixture();
    const a = hashEmail("a@example.com");
    const b = hashEmail("b@example.com");
    await passport.mintPassportFor("SKU-9", a);
    await expect(passport.transferCustody(0, b)).to.emit(passport, "CustodyTransferred").withArgs(0, a, b);
    expect((await passport.productData(0)).custodianHash).to.equal(b);
    await expect(passport.transferCustody(0, ethers.ZeroHash)).to.be.revertedWith("ProductPassport: empty custodian");
  });

  it("blocks non-owners from minting, updating or transferring", async function () {
    const { passport, otherAccount } = await deployPassportFixture();
    await passport.mintPassport("SKU-1");
    const asOther = passport.connect(otherAccount);
    await expect(asOther.mintPassport("SKU-2")).to.be.revertedWithCustomError(passport, "OwnableUnauthorizedAccount");
    await expect(asOther.updateStatus(0, "Recycle")).to.be.revertedWithCustomError(
      passport,
      "OwnableUnauthorizedAccount"
    );
    await expect(asOther.transferCustody(0, hashEmail("x@y.z"))).to.be.revertedWithCustomError(
      passport,
      "OwnableUnauthorizedAccount"
    );
  });
});
