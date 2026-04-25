import React, { Component } from 'react';

class Main extends Component {

  render() {
    const currentAccount = (this.props.account || '').toLowerCase()
    return (
      <div id="content" className="market-shell">
        <section className="panel-card">
          <h1 className="panel-title">Add Product</h1>
          <p className="panel-subtitle">Set a name and a sale price in ETH. Small values like 0.01 are allowed.</p>
          <form
            className="product-form"
            onSubmit={(event) => {
              event.preventDefault()
              const name = this.productName.value
              const price = window.web3.utils.toWei(this.productPrice.value.toString(), 'Ether')
              this.props.createProduct(name, price)
            }}
          >
            <div className="form-group mr-sm-2">
              <input
                id="productName"
                type="text"
                ref={(input) => { this.productName = input }}
                className="form-control modern-input"
                placeholder="Product name"
                required />
            </div>
            <div className="form-group mr-sm-2">
              <input
                id="productPrice"
                type="number"
                step="0.01"
                min="0.01"
                ref={(input) => { this.productPrice = input }}
                className="form-control modern-input"
                placeholder="Price in ETH (e.g. 0.10)"
                required />
            </div>
            <button type="submit" className="btn modern-btn primary-btn" disabled={!this.props.ready}>Add Product</button>
            {!this.props.ready && <p className="status-note mt-2">Waiting for MetaMask account and contract to finish loading...</p>}
          </form>
        </section>

        <section className="panel-card">
          <h2 className="panel-title">Buy Product</h2>
          <div className="table-wrap">
            <table className="table modern-table">
              <thead>
                <tr>
                  <th scope="col">#</th>
                  <th scope="col">Name</th>
                  <th scope="col">Price</th>
                  <th scope="col">Owner</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody id="productList">
                { this.props.products.map((product, key) => {
                  const isOwner = (product.owner || '').toLowerCase() === currentAccount
                  const isSold = !!product.purchased
                  const actionLabel = isSold ? 'Sold' : isOwner ? 'Switch Account' : 'Buy Now'

                  return(
                    <tr key={key}>
                      <th scope="row">{product.id.toString()}</th>
                      <td>{product.name}</td>
                      <td>{window.web3.utils.fromWei(product.price.toString(), 'Ether')} ETH</td>
                      <td className="address-cell">{product.owner}</td>
                      <td>
                        <button
                          className={`btn modern-btn ${isOwner ? 'switch-btn' : 'buy-btn'}`}
                          disabled={isSold}
                          title={isOwner ? 'You cannot buy your own product. Switch MetaMask account to buy this item.' : ''}
                          onClick={() => {
                            if (isOwner) {
                              window.alert('This is your product. Switch MetaMask account to a different Ganache account to buy it.')
                              return
                            }
                            this.props.purchaseProduct(product.id.toString(), product.price.toString())
                          }}
                        >
                          {actionLabel}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <p className="status-note mt-3">You cannot buy products listed by the currently connected wallet. Use another MetaMask account to purchase them.</p>
        </section>
      </div>
    );
  }
}

export default Main;
